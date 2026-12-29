import { Expr } from '../ast';
import { IRExpr, IRCall, usesInput } from '../ir';
import { transform } from '../transform';
import { TypeAnnotations } from '../types';
import { EmitContext } from '../stdlib';
import { createPythonBinding, isNativeBinaryOp, PYTHON_OP_MAP } from '../bindings/python';
import { constraintMessage, Emitter, emit } from './_emit';
import * as py from './python-code';
import { Python } from './python-code';
import { ownEntry } from '../lookup';

/**
 * Python compilation options
 */
export interface PythonCompileOptions {
  /** If true, immediately execute the function with None as input */
  execute?: boolean;
  /** If true, strip guard/check assertions from output */
  stripGuards?: boolean;
  /**
   * Types the checker found for the AST, from `typecheckWithAnnotations`.
   *
   * With it, a declared field or coerced value gets a typed implementation
   * instead of a runtime dispatcher. Without it the emission is exactly what
   * it always was, which is why the compile path never calls the checker
   * itself.
   */
  types?: TypeAnnotations;
  /** Dispatch every call as though no operand type were known. */
  forceDynamic?: boolean;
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

/**
 * Python operator precedence (higher = binds tighter)
 */
const PY_PRECEDENCE: Record<string, number> = {
  'or': 0,
  'and': 1,
  '==': 2, '!=': 2,
  '<': 3, '>': 3, '<=': 3, '>=': 3,
  '+': 4, '-': 4,
  '*': 5, '/': 5, '%': 5,
  '**': 6,
};

/** The operators Python chains, and PostgreSQL refuses to associate. */
const COMPARISONS = ['==', '!=', '<', '>', '<=', '>='];

/**
 * Check if an IR expression needs parentheses when used as child of a binary op
 */
function needsParens(child: IRExpr, parentOp: string, side: 'left' | 'right'): boolean {
  if (!isNativeBinaryOp(child)) return false;

  const call = child as IRCall;
  const childOp = PYTHON_OP_MAP[call.fn];
  if (!childOp) return false;

  const parentPrec = PY_PRECEDENCE[parentOp] || 0;
  const childPrec = PY_PRECEDENCE[childOp] || 0;

  if (childPrec < parentPrec) return true;
  if (childPrec === parentPrec && side === 'right' && (parentOp === '-' || parentOp === '/')) {
    return true;
  }
  // Python *chains* comparisons rather than nesting them: `1 < 2 == True` is
  // `1 < 2 and 2 == True`, which is False where Elo means `(1 < 2) == true`.
  // The table above gives the ordering operators a tighter precedence than
  // equality, as C does, but Python has one comparison level and chains across
  // all of it — so a comparison inside a comparison is always parenthesised,
  // whatever their relative precedence here.
  if (COMPARISONS.includes(parentOp) && COMPARISONS.includes(childOp)) {
    return true;
  }

  return false;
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
  const ir = transform(expr, new Map(), new Set(), { types: options?.types, forceDynamic: options?.forceDynamic });
  const actuallyUsesInput = usesInput(ir);
  // Helpers are provided by the prelude (--prelude-only), not embedded
  // per-expression, so the set is collected and not read back.
  const requiredHelpers = new Set<string>();
  const code = emit(ir, pyEmitter, { stripGuards: options?.stripGuards || false, memo: new Map() }, requiredHelpers);

  // Wrap as lambda: (lambda _: CODE)(None)
  return { code: py.program(code, options?.execute || false), usesInput: actuallyUsesInput };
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
  needsParens,
  code: {
    length: code => code.length,
    number: py.num,
    paren: py.paren,
    unproven: py.unproven,
    checked: (helper, code, kinds) => py.helperCall(helper, code, ...kinds.map(py.kind)),
  },

  boolLiteral: (value) => py.keyword(value ? 'True' : 'False'),
  nullLiteral: py.keyword('None'),
  stringLiteral: (value) => py.str(value),

  dateLiteral: (value) => py.call('_elo_dt', ...value.split('-').map(Number).map(py.num)),

  datetimeLiteral: (value) => {
    const [datePart, timePart] = value.replace(/Z$/, '').split('T');
    const date = datePart.split('-').map(Number);
    if (!timePart) return py.call('_elo_dt', ...date.map(py.num));
    const [th, tm, ts] = timePart.split(':').map(Number);
    return py.call('_elo_dt', ...[...date, th, tm, ts || 0].map(py.num));
  },

  durationLiteral: (value) => py.call('EloDuration.from_iso', py.str(value)),

  objectLiteral: (properties) => py.dict(properties.map(p => [p.key, p.value] as const)),

  arrayLiteral: (elements) => py.array(elements),

  variable: (name) => py.name(name, 'variable name'),

  // A field is read by the guard helper, never by `x[k]` or `x.k`.
  memberAccess: (object, property, ir, ctx) => {
    ctx.requireHelper('kMember');
    return py.helperCall('kMember', object, py.identifierString(property, 'member_access property'));
  },

  letExpr: (bindings, body) => py.letBlock(bindings.map(b => [b.name, b.value] as const), body),

  ifExpr: (condition, then, otherwise) => py.conditional(condition, then, otherwise),

  lambda: (params, body) => py.lambda(params, body, 'lambda parameter'),

  applyHelper: 'kApply',
  apply: (fn, args) => py.helperCall('kApply', fn, ...args),

  alternative: (alternatives) => py.firstPresent(alternatives.map(({ code }) => code)),

  datapath: (segments) => py.pathArray(segments),

  typedef: (definitions, body, ctx) => {
    ctx.requireHelper('pUnwrap');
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
        'Date': 'pDate',
        'Datetime': 'pDatetime',
        'Duration': 'pDuration',
        'Data': 'pData',
      };
      const parserName = ownEntry(parserMap, typeExpr.name);
      if (parserName) {
        ctx.requireHelper(parserName);
        return py.helper(parserName);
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
        return py.helperCall('pSchema', py.array(entries), py.word('closed'), py.keyword('None'));
      }
      if (typeExpr.extras === 'ignored') {
        return py.helperCall('pSchema', py.array(entries), py.word('ignored'), py.keyword('None'));
      }
      return py.helperCall('pSchema', py.array(entries), py.word('typed'), emitTypeExprParser(typeExpr.extras, ctx));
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
