import { Expr } from '../ast';
import { usesInput } from '../ir';
import { transform } from '../transform';
import { InputOptions, readInput } from '../input';
import { Limits, limitsOf } from '../limits';
import { TypeAnnotations } from '../types';
import { EmitContext, digArg, digOf } from '../stdlib';
import { createJavaScriptBinding } from '../bindings/javascript';
import * as js from './js-code';
import { Js } from './js-code';
import { JS_HELPERS } from '../runtime';
import { assertSafeIdentifier, timezoneOf } from './_validate';
import { constraintMessage, Emitter, emitProgram, resolveHelpers } from './_emit';
import { ownEntry } from '../lookup';

/**
 * JavaScript compilation options
 */
export interface JavaScriptCompileOptions extends InputOptions {
  /**
   * The timezone of the program, by its IANA name: `Europe/Brussels`. NOW and
   * TODAY are read in it, and Date, Datetime and a declared field convert to
   * it what says another. The one of the host by default.
   */
  timezone?: string;
  /** The limits of this compile, where they differ from the defaults: see `Limits`. */
  limits?: Partial<Limits>;
  /**
   * The answer goes to another program of Elo and not to a host: its dates stay
   * calendar dates, where a host is given the instants they are in the timezone
   * of the program.
   */
  calendarAnswer?: boolean;
  /** If true, always wrap output as a function (even if _ is not used) */
  asFunction?: boolean;
  /** If true, immediately execute the function with null as input */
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
 * Result of JavaScript compilation
 */
export interface JavaScriptCompileResult {
  /** The generated JavaScript code */
  code: string;
  /** Whether the code uses the input variable _ */
  usesInput: boolean;
}

/**
 * Compiles Elo expressions to JavaScript code
 * Uses luxon for temporal operations
 *
 * This compiler works in two phases:
 * 1. Transform AST to typed IR
 * 2. Emit JavaScript from IR, through the shared walk in `_emit.ts`
 * 3. Wrap in IIFE with helper definitions if needed
 *
 * If the expression uses `_` (input variable), the output is a function
 * that takes `_` as a parameter instead of an IIFE.
 */
export function compileToJavaScript(expr: Expr, options?: JavaScriptCompileOptions): string {
  const result = compileToJavaScriptWithMeta(expr, options);
  return result.code;
}

/**
 * Compiles Elo expressions to JavaScript with metadata about input usage.
 * Use this when you need to know if the expression uses input.
 *
 * Every Elo program compiles to a function taking _ as input parameter.
 * The usesInput field indicates whether _ is actually referenced.
 */
export function compileToJavaScriptWithMeta(expr: Expr, options?: JavaScriptCompileOptions): JavaScriptCompileResult {
  const read = readInput(expr, options);
  const ir = transform(read.expr, new Map(), new Set(), read.options);
  const actuallyUsesInput = usesInput(ir);
  const requiredHelpers = new Set<string>();
  const limits = limitsOf(options?.limits);
  const dig = digOf(options?.dig);
  const code = emitProgram(ir, jsEmitter, { stripGuards: options?.stripGuards || false, dig, memo: new Map(), limits, timezone: timezoneOf(options?.timezone), calendarAnswer: options?.calendarAnswer }, requiredHelpers);

  const text = js.program(resolveHelpers(requiredHelpers, JS_HELPERS), code, options?.execute === true, limits, dig === 'given');
  return { code: text, usesInput: actuallyUsesInput };
}

// Create the JavaScript standard library binding
const jsLib = createJavaScriptBinding();

/**
 * How JavaScript spells each kind of IR node.
 *
 * The walk itself lives in `_emit.ts`; this is the whole of what makes the
 * emission JavaScript. Children arrive already emitted.
 */
const jsEmitter: Emitter<Js> = {
  lib: jsLib,
  operandHelper: 'kArg',
  truthHelper: 'kTruthy',
  resultHelper: 'kResult',
  functionHelper: 'kAnswers',
  code: {
    length: code => code.length,
    number: js.num,
    paren: js.paren,
    unproven: js.unproven,
    checked: (helper, code, kinds) => js.helperCall(helper, code, ...kinds.map(js.kind)),
    answered: (helper, code, timezone, functions) =>
      js.helperCall(helper, code, js.str(timezone), ...(functions > 1 ? [js.num(functions)] : [])),
  },

  boolLiteral: (value) => js.keyword(value ? 'true' : 'false'),
  nullLiteral: js.keyword('null'),
  stringLiteral: (value) => js.str(value),
  // A Date or a Datetime in Elo is a zone-free wall clock: the literal means
  // the time it spells, and nothing about the host may move it. Ruby, Python
  // and PostgreSQL have no ambient zone to apply; Luxon does, and `fromISO`
  // without a zone converts into it — so two dates a whole number of days
  // apart came out 59.958 days apart across a DST transition, and `day(...)`
  // answered the day before. So every DateTime the emission builds from text is
  // in UTC, and marked as a calendar date: here and in `bot`/`eot`.
  dateLiteral: (value) => js.globalCall('DateTime.fromISO', js.str(value), js.calendarDate()),
  datetimeLiteral: (value) => js.globalCall('DateTime.fromISO', js.str(value), js.calendarDate()),
  durationLiteral: (value) => js.globalCall('Duration.fromISO', js.str(value)),

  // Wrapped in parens to avoid the ambiguity with a block.
  //
  // `__proto__: v` as a bare (or quoted) key runs the [[Prototype]] setter
  // instead of defining a data property — so `{__proto__: x}` would repoint the
  // object's prototype, losing the key and, with a function value, defeating a
  // `typeof === 'object'` guard downstream. A *computed* key `['__proto__']: v`
  // defines an own property, which is what Elo means by a key named __proto__.
  objectLiteral: (properties) =>
    js.object(properties.map(p => [p.key, p.value] as const), 'object_literal key'),

  arrayLiteral: (elements) => js.array(elements),

  variable: (name) => js.name(name, 'variable name'),

  // A plain `obj.prop` read walks the prototype chain, so naming a host builtin
  // (`toString`, `map`, `call`...) hands back a live function rather than data.
  // kMember reads an own property only, returning null otherwise — which is
  // already what an absent key means in Elo. A data key shadows any namesake on
  // the prototype, so real access is unchanged.
  memberAccess: (object, property, ir, ctx) => {
    ctx.requireHelper('kMember');
    return js.helperCall('kMember', object, js.str(assertSafeIdentifier(property, 'member_access property')), ...digArg(ctx, js));
  },

  letExpr: (bindings, body) => js.letBlock(bindings.map(b => [b.name, b.value] as const), body),

  ifExpr: (condition, then, otherwise) => js.conditional(condition, then, otherwise),

  lambda: (params, body) => js.arrow(params, body, 'lambda parameter'),

  applyHelper: 'kApply',
  apply: (fn, args) => js.helperCall('kApply', fn, ...args),

  // A nullish coalescing chain: a ?? b ?? c, each branch parenthesised when
  // it is a complex expression.
  alternative: (alternatives) => {
    const alts = alternatives.map(({ code, node }) =>
      node.type === 'call' || node.type === 'alternative' ? js.paren(code) : code
    );
    return js.paren(alts.reduce((all, alt) => js.op(all, '??', alt)));
  },

  datapath: (segments) => js.pathArray(segments),

  typedef: (definitions, body, ctx) => {
    ctx.requireHelper('pRead');
    return js.typedefBlock(definitions.map(d => [d.name, d.parser] as const), body);
  },

  typeParser: emitTypeExprParser,

  guard: (constraints, body, guardType, ctx) => {
    // The error says which kind of assertion it was and what it was called,
    // so a host does not have to read that back out of the message.
    ctx.requireHelper('pRaise');
    return js.guardBlock(guardType, constraints, body);
  },

  unsupported: {},
};

/**
 * Emit a parser function for a type expression
 */
function emitTypeExprParser(
  typeExpr: import('../ir').IRTypeExpr,
  ctx: EmitContext<Js>
): Js {
  switch (typeExpr.kind) {
    case 'type_ref': {
      // Map type name to parser helper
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
          ? js.helperCall(parserName, js.str(ctx.timezone))
          : js.helper(parserName);
      }
      // Check if it's a user-defined type (uppercase identifier not in built-ins)
      // User-defined types are referenced as _p_TypeName
      const firstChar = typeExpr.name.charAt(0);
      if (firstChar === firstChar.toUpperCase() && firstChar !== firstChar.toLowerCase()) {
        return js.parserName(typeExpr.name, 'type reference');
      }
      throw new Error(`Unknown type in type definition: ${typeExpr.name}`);
    }

    case 'type_schema': {
      ctx.requireHelper('pSchema');
      const props = typeExpr.properties.map(prop => {
        const propParser = emitTypeExprParser(prop.typeExpr, ctx);
        const key = assertSafeIdentifier(prop.key, 'type_schema property key');
        return js.array([js.str(key), propParser, js.keyword(prop.optional ? 'true' : 'false')]);
      });

      let extrasMode: Js;
      let extrasParser = js.keyword('null');
      if (typeExpr.extras === undefined || typeExpr.extras === 'closed') {
        extrasMode = js.word('closed');
      } else if (typeExpr.extras === 'ignored') {
        extrasMode = js.word('ignored');
      } else {
        extrasMode = js.word('typed');
        extrasParser = emitTypeExprParser(typeExpr.extras, ctx);
      }

      return js.helperCall('pSchema', js.array(props), extrasMode, extrasParser, ...digArg(ctx, js));
    }

    case 'subtype_constraint': {
      ctx.requireHelper('pSubtype');
      const baseParser = emitTypeExprParser(typeExpr.baseType, ctx);

      // A constraint is its own kind of failure, and carries the label it was
      // written under.
      const checks = typeExpr.constraints.map(c => {
        const conditionCode = ctx.emitCondition!(c.condition);
        const label = c.label;
        const errorMsg = constraintMessage('constraint', label);
        const labelCode = label ? js.str(label) : js.keyword('null');
        const check = js.arrow([typeExpr.variable], conditionCode, 'subtype_constraint variable');
        return js.array([js.str(errorMsg), labelCode, check]);
      });

      return js.helperCall('pSubtype', baseParser, js.array(checks));
    }

    case 'array_type': {
      ctx.requireHelper('pArray');
      return js.helperCall('pArray', emitTypeExprParser(typeExpr.elementType, ctx));
    }

    case 'union_type': {
      ctx.requireHelper('pUnion');
      const parsers = typeExpr.types.map(t => emitTypeExprParser(t, ctx));
      return js.helperCall('pUnion', js.array(parsers));
    }
  }
}
