import { Expr } from '../ast';
import { usesInput } from '../ir';
import { transform } from '../transform';
import { InputOptions, readInput } from '../input';
import { Limits, limitsOf } from '../limits';
import { TypeAnnotations } from '../types';
import { EmitContext, digArg, digOf } from '../stdlib';
import { createPythonBinding } from '../bindings/python';
import { constraintMessage, Emitter, emitProgram } from './_emit';
import * as py from './python-code';
import { Python } from './python-code';
import { ownEntry } from '../lookup';
import { timezoneOf } from './_validate';

/**
 * Python compilation options
 */
export interface PythonCompileOptions extends InputOptions {
  /**
   * The timezone of the program, by its IANA name: `Europe/Brussels`. NOW and
   * TODAY are read in it, and Date, Datetime and a declared field convert to
   * it what says another. The one of the host by default.
   */
  timezone?: string;
  /** The limits of this compile, where they differ from the defaults: see `Limits`. */
  limits?: Partial<Limits>;
  /** If true, immediately execute the function with None as input */
  execute?: boolean;
  /** If true, strip guard/check assertions from output: only with `trustInput` */
  stripGuards?: boolean;
  /**
   * Types found for the AST by `typecheckWithAnnotations`, for the tests: the
   * emission they select has to answer what the plain one answers. A host
   * declares its input with `inputType`.
   */
  types?: TypeAnnotations;
  /** Dispatch every call as though no operand type were known. */
  forceDynamic?: boolean;
  /**
   * What reads a field: the default dig, `'attributes'`, the ready-made one
   * that reads the objects of the host too, or `'given'`, the one the host
   * gives at each call, in a context that is the second operand of the
   * program. See `web/src/pages/host-objects.astro`.
   */
  dig?: 'default' | 'attributes' | 'given';
}

/**
 * Result of Python compilation
 */
export interface PythonCompileResult {
  /** The generated Python code */
  code: string;
  /** Whether the code uses the input variable _ */
  usesInput: boolean;
}

// Create the Python standard library binding
const pyLib = createPythonBinding();

/**
 * Compiles Elo expressions to Python code
 */
export function compileToPython(expr: Expr, options?: PythonCompileOptions): string {
  const result = compileToPythonWithMeta(expr, options);
  return result.code;
}

/**
 * Compiles Elo expressions to Python with metadata about input usage.
 */
export function compileToPythonWithMeta(expr: Expr, options?: PythonCompileOptions): PythonCompileResult {
  const read = readInput(expr, options);
  const ir = transform(read.expr, new Map(), new Set(), read.options);
  const actuallyUsesInput = usesInput(ir);
  // Helpers are provided by the prelude (--prelude-only), not embedded
  // per-expression, so the set is collected and not read back.
  const requiredHelpers = new Set<string>();
  const dig = digOf(options?.dig);
  const code = emitProgram(ir, pyEmitter, { stripGuards: options?.stripGuards || false, dig, memo: new Map(), limits: limitsOf(options?.limits), timezone: timezoneOf(options?.timezone) }, requiredHelpers);

  // Wrap as lambda: (lambda _: CODE)(None)
  return { code: py.program(code, options?.execute || false, dig === 'given'), usesInput: actuallyUsesInput };
}


/**
 * How Python spells each kind of IR node.
 *
 * The walk itself lives in `_emit.ts`; this is the whole of what makes the
 * emission Python. Children arrive already emitted.
 *
 * Python has no block expression, so a sequence is a tuple read at `[-1]` and
 * a binding is a walrus.
 */
const pyEmitter: Emitter<Python> = {
  lib: pyLib,
  operandHelper: 'kArg',
  truthHelper: 'kTruthy',
  resultHelper: 'kResult',
  functionHelper: 'kAnswers',
  code: {
    length: code => code.length,
    number: py.num,
    paren: py.paren,
    unproven: py.unproven,
    checked: (helper, code, kinds) => py.helperCall(helper, code, ...kinds.map(py.kind)),
    answered: (helper, code, timezone, functions) =>
      py.helperCall(helper, code, py.str(timezone), ...(functions > 1 ? [py.num(functions)] : [])),
  },

  boolLiteral: (value) => py.keyword(value ? 'True' : 'False'),
  nullLiteral: py.keyword('None'),
  stringLiteral: (value) => py.str(value),

  dateLiteral: (value) => py.call('_elo_dt', ...value.split('-').map(Number).map(py.num)),

  datetimeLiteral: (value) => {
    const [datePart, timePart] = value.replace(/Z$/, '').split('T');
    const date = datePart.split('-').map(Number);
    if (!timePart) return py.call('_elo_dt', ...date.map(py.num));
    // To the millisecond, as Datetime(...) reads a text. The seconds are a whole
    // number to Python: it takes the rest as microseconds.
    const [time, fraction = ''] = timePart.split('.');
    const [th, tm, ts] = time.split(':').map(Number);
    const micros = Number(fraction.slice(0, 3).padEnd(3, '0')) * 1000;
    return py.call('_elo_dt', ...[...date, th, tm, ts || 0, ...(micros ? [micros] : [])].map(py.num));
  },

  durationLiteral: (value) => py.call('EloDuration.from_iso', py.str(value)),

  objectLiteral: (properties) => py.dict(properties.map(p => [p.key, p.value] as const)),

  arrayLiteral: (elements) => py.array(elements),

  variable: (name) => py.name(name, 'variable name'),

  // A field is read by the guard helper, never by `x[k]` or `x.k`.
  memberAccess: (object, property, ir, ctx) => {
    ctx.requireHelper('kMember');
    return py.helperCall('kMember', object, py.identifierString(property, 'member_access property'), ...digArg(ctx, py));
  },

  letExpr: (bindings, body) => py.letBlock(bindings.map(b => [b.name, b.value] as const), body),

  ifExpr: (condition, then, otherwise) => py.conditional(condition, then, otherwise),

  lambda: (params, body) => py.lambda(params, body, 'lambda parameter'),

  applyHelper: 'kApply',
  apply: (fn, args) => py.helperCall('kApply', fn, ...args),

  alternative: (alternatives) => py.firstPresent(alternatives.map(({ code }) => code)),

  datapath: (segments) => py.pathArray(segments),

  typedef: (definitions, body, ctx) => {
    ctx.requireHelper('pRead');
    return py.typedefBlock(definitions.map(d => [d.name, d.parser] as const), body);
  },

  typeParser: emitTypeExprParser,

  guard: (constraints, body, guardType, ctx) => {
    ctx.requireHelper('pAssert');
    return py.guardBlock(guardType, constraints, body);
  },

  unsupported: {},
};

function emitTypeExprParser(
  typeExpr: import('../ir').IRTypeExpr,
  ctx: EmitContext<Python>
): Python {
  switch (typeExpr.kind) {
    case 'type_ref': {
      const parserMap: Record<string, string> = {
        'Any': 'pAny',
        'Null': 'pNull',
        'String': 'pString',
        'Int': 'pInt',
        'Float': 'pFloat',
        'Bool': 'pBool',
        'Boolean': 'pBool',
        'Date': 'pDateIn',
        'Datetime': 'pDatetimeIn',
        'Duration': 'pDuration',
        'Data': 'pData',
      };
      const parserName = ownEntry(parserMap, typeExpr.name);
      if (parserName) {
        ctx.requireHelper(parserName);
        // Date and Datetime convert to the timezone of the program.
        return parserName === 'pDateIn' || parserName === 'pDatetimeIn'
          ? py.helperCall(parserName, py.str(ctx.timezone))
          : py.helper(parserName);
      }
      const firstChar = typeExpr.name.charAt(0);
      if (firstChar === firstChar.toUpperCase() && firstChar !== firstChar.toLowerCase()) {
        return py.parserName(typeExpr.name, 'type reference');
      }
      throw new Error(`Unknown type in type definition: ${typeExpr.name}`);
    }

    case 'type_schema': {
      ctx.requireHelper('pSchema');
      const entries = typeExpr.properties.map(prop => py.tuple(
        py.identifierString(prop.key, 'type_schema property key'),
        emitTypeExprParser(prop.typeExpr, ctx),
        py.keyword(prop.optional ? 'True' : 'False')
      ));
      if (typeExpr.extras === undefined || typeExpr.extras === 'closed') {
        return py.helperCall('pSchema', py.array(entries), py.word('closed'), py.keyword('None'), ...digArg(ctx, py));
      }
      if (typeExpr.extras === 'ignored') {
        return py.helperCall('pSchema', py.array(entries), py.word('ignored'), py.keyword('None'), ...digArg(ctx, py));
      }
      return py.helperCall('pSchema', py.array(entries), py.word('typed'), emitTypeExprParser(typeExpr.extras, ctx), ...digArg(ctx, py));
    }

    case 'subtype_constraint': {
      ctx.requireHelper('pSubtype');
      const baseParser = emitTypeExprParser(typeExpr.baseType, ctx);
      const checks = typeExpr.constraints.map(c => py.tuple(
        py.str(constraintMessage('constraint', c.label)),
        c.label ? py.str(c.label) : py.keyword('None'),
        py.lambda([typeExpr.variable], ctx.emitCondition!(c.condition), 'subtype_constraint variable')
      ));
      return py.helperCall('pSubtype', baseParser, py.array(checks));
    }

    case 'array_type': {
      ctx.requireHelper('pArray');
      return py.helperCall('pArray', emitTypeExprParser(typeExpr.elementType, ctx));
    }

    case 'union_type': {
      ctx.requireHelper('pUnion');
      return py.helperCall('pUnion', py.array(typeExpr.types.map(t => emitTypeExprParser(t, ctx))));
    }
  }
}
