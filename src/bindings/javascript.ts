/**
 * JavaScript stdlib binding for Elo
 *
 * This module defines how Elo IR functions are emitted as JavaScript code.
 * Uses luxon for temporal operations.
 */

import { IRExpr } from '../ir';
import { Types } from '../types';
import { StdLib, identity, simpleBinaryOp, nullary, fnCall, helperCall, prefixSign, FunctionEmitter, EmitContext } from '../stdlib';
import { parseExtractTemplate, buildExtractPattern } from '../extract';

/**
 * The zone every DateTime this target builds is pinned to.
 *
 * Elo's Date and Datetime are zone-free wall clocks. Luxon is the only one of
 * the four runtimes with an ambient zone, so leaving it to decide made the
 * same expression answer differently per host — see the comment on
 * `dateLiteral` in `src/compilers/javascript.ts`.
 */
export const UTC_ZONE = '{ zone: "utc" }';

/**
 * Helper for type selector using Finitio parser + pUnwrap.
 * Generates: pUnwrap(pParser(value, ''))
 * This throws on parse failure instead of returning null.
 */
function parserUnwrap(parserName: string): FunctionEmitter<string> {
  return (args, ctx) => {
    ctx.requireHelper(parserName);
    ctx.requireHelper('pUnwrap');
    const emittedArg = ctx.emit(args[0]);
    return `pUnwrap(${parserName}(${emittedArg}, ''))`;
  };
}

/**
 * Check if a call will be emitted as a native JS binary operator
 */
export function isNativeBinaryOp(ir: IRExpr): boolean {
  if (ir.type !== 'call') return false;
  const { fn, argTypes } = ir;

  // Arithmetic with numeric types
  if (['add', 'sub', 'mul', 'div', 'mod'].includes(fn)) {
    const [left, right] = argTypes;
    if ((left.kind === 'int' || left.kind === 'float') &&
        (right.kind === 'int' || right.kind === 'float')) {
      return true;
    }
    // String concatenation
    if (fn === 'add' && left.kind === 'string' && right.kind === 'string') {
      return true;
    }
  }

  // Comparison and logical operators
  if (['lt', 'gt', 'lte', 'gte', 'eq', 'neq', 'and', 'or'].includes(fn)) {
    return true;
  }

  return false;
}

/**
 * Create the JavaScript standard library binding
 */
/** A list function's block, checked to be a function at run time (kFn). */
function fnArg(e: IRExpr, ctx: EmitContext<string>): string {
  ctx.requireHelper('kFn');
  return `kFn(${ctx.emit(e)})`;
}

export function createJavaScriptBinding(): StdLib<string> {
  const jsLib = new StdLib<string>();

  // Temporal nullary functions
  // `NOW` and `TODAY` keep the host's zone, where every literal drops it.
  // They are the one temporal value whose answer *is* the host's clock, and a
  // host is documented to hand its own `DateTime.now()` in as `_` (see the
  // `compile()` example in README), so these have to stay comparable with it.
  // The seam that leaves — `TODAY` against a zone-free literal — is recorded
  // in `.claude/tasks/ideation/0255`; it is not this target's to settle alone.
  jsLib.register('today', [], nullary("DateTime.now().startOf('day')"));
  jsLib.register('now', [], nullary('DateTime.now()'));
  jsLib.register('bot', [], nullary(`DateTime.fromISO("0001-01-01T00:00:00.000Z", ${UTC_ZONE})`));
  jsLib.register('eot', [], nullary(`DateTime.fromISO("9999-12-31T23:59:59.999Z", ${UTC_ZONE})`));

  // Period boundary functions
  const periodBoundaryMap: Record<string, string> = {
    'start_of_day': "startOf('day')",
    'end_of_day': "endOf('day')",
    'start_of_week': "startOf('week')",
    'end_of_week': "endOf('week')",
    'start_of_month': "startOf('month')",
    'end_of_month': "endOf('month')",
    'start_of_quarter': "startOf('quarter')",
    'end_of_quarter': "endOf('quarter')",
    'start_of_year': "startOf('year')",
    'end_of_year': "endOf('year')",
  };

  // camelCase aliases for use as stdlib functions on date/datetime values
  const camelCaseMap: Record<string, string> = {
    'startOfDay': "startOf('day')",
    'endOfDay': "endOf('day')",
    'startOfWeek': "startOf('week')",
    'endOfWeek': "endOf('week')",
    'startOfMonth': "startOf('month')",
    'endOfMonth': "endOf('month')",
    'startOfQuarter': "startOf('quarter')",
    'endOfQuarter': "endOf('quarter')",
    'startOfYear': "startOf('year')",
    'endOfYear': "endOf('year')",
  };

  for (const [fn, method] of Object.entries(periodBoundaryMap)) {
    jsLib.register(fn, [Types.datetime], (args, ctx) => `${ctx.emit(args[0])}.${method}`);
  }
  for (const [fn, method] of Object.entries(camelCaseMap)) {
    for (const t of [Types.date, Types.datetime]) {
      jsLib.register(fn, [t], (args, ctx) => `${ctx.emit(args[0])}.${method}`);
    }
  }

  // Numeric arithmetic - native JS operators only for known numeric types
  // Unknown types fall through to elo.* fallback
  for (const leftType of [Types.int, Types.float]) {
    for (const rightType of [Types.int, Types.float]) {
      jsLib.register('add', [leftType, rightType], simpleBinaryOp('+'));
      jsLib.register('sub', [leftType, rightType], simpleBinaryOp('-'));
      jsLib.register('mul', [leftType, rightType], simpleBinaryOp('*'));
      jsLib.register('div', [leftType, rightType], simpleBinaryOp('/'));
      // Not a bare `%`: JavaScript truncates where Elo floors. Same reason
      // `round` goes through kRound — when the native operator disagrees with
      // Elo's semantics, the helper is the emission.
      jsLib.register('mod', [leftType, rightType], helperCall('kMod'));
      // Via kPow, not a bare Math.pow: the helper refuses a result whose bit
      // length would exceed the cap, so `2 ^ 1e9` is refused here exactly as it
      // is on Ruby/Python (which would otherwise build the bignum).
      jsLib.register('pow', [leftType, rightType], helperCall('kPow'));
    }
  }

  // String concatenation
  jsLib.register('add', [Types.string, Types.string], simpleBinaryOp('+'));

  // String multiplication (repeat), length-bounded to prevent OOM
  jsLib.register('mul', [Types.string, Types.int], (args, ctx) => {
    ctx.requireHelper('kRepeat');
    return `kRepeat(${ctx.emit(args[0])}, ${ctx.emit(args[1])})`;
  });
  jsLib.register('mul', [Types.int, Types.string], (args, ctx) => {
    ctx.requireHelper('kRepeat');
    return `kRepeat(${ctx.emit(args[1])}, ${ctx.emit(args[0])})`;
  });

  // List concatenation
  jsLib.register('add', [Types.array, Types.array], (args, ctx) =>
    `${ctx.emit(args[0])}.concat(${ctx.emit(args[1])})`);

  // Temporal addition
  jsLib.register('add', [Types.date, Types.duration], (args, ctx) =>
    `${ctx.emit(args[0])}.plus(${ctx.emit(args[1])})`);
  jsLib.register('add', [Types.datetime, Types.duration], (args, ctx) =>
    `${ctx.emit(args[0])}.plus(${ctx.emit(args[1])})`);
  jsLib.register('add', [Types.duration, Types.date], (args, ctx) =>
    `${ctx.emit(args[1])}.plus(${ctx.emit(args[0])})`);
  jsLib.register('add', [Types.duration, Types.datetime], (args, ctx) =>
    `${ctx.emit(args[1])}.plus(${ctx.emit(args[0])})`);
  jsLib.register('add', [Types.duration, Types.duration], (args, ctx) =>
    `${ctx.emit(args[0])}.plus(${ctx.emit(args[1])})`);

  // Temporal subtraction
  jsLib.register('sub', [Types.date, Types.duration], (args, ctx) =>
    `${ctx.emit(args[0])}.minus(${ctx.emit(args[1])})`);
  jsLib.register('sub', [Types.datetime, Types.duration], (args, ctx) =>
    `${ctx.emit(args[0])}.minus(${ctx.emit(args[1])})`);
  // Duration minus duration keeps each unit, so the calendar months survive:
  // P1M - P10D is one month and minus ten days, not twenty nominal days.
  jsLib.register('sub', [Types.duration, Types.duration], (args, ctx) =>
    `${ctx.emit(args[0])}.minus(${ctx.emit(args[1])})`);

  // Duration scaling: n * duration or duration * n.
  //
  // An integer scales each unit, so P1M * 2 is two calendar months. A
  // non-integer cannot — half a calendar month is not a thing — so it
  // collapses to the nominal length, which is the same answer division gives.
  jsLib.register('mul', [Types.int, Types.duration], (args, ctx) =>
    `${ctx.emit(args[1])}.mapUnits(u => u * ${ctx.emit(args[0])})`);
  jsLib.register('mul', [Types.float, Types.duration], (args, ctx) =>
    `Duration.fromMillis(${ctx.emit(args[1])}.toMillis() * ${ctx.emit(args[0])})`);
  jsLib.register('mul', [Types.duration, Types.int], (args, ctx) =>
    `${ctx.emit(args[0])}.mapUnits(u => u * ${ctx.emit(args[1])})`);
  jsLib.register('mul', [Types.duration, Types.float], (args, ctx) =>
    `Duration.fromMillis(${ctx.emit(args[0])}.toMillis() * ${ctx.emit(args[1])})`);

  // Duration division
  jsLib.register('div', [Types.duration, Types.int], (args, ctx) =>
    `Duration.fromMillis(${ctx.emit(args[0])}.toMillis() / ${ctx.emit(args[1])})`);
  jsLib.register('div', [Types.duration, Types.float], (args, ctx) =>
    `Duration.fromMillis(${ctx.emit(args[0])}.toMillis() / ${ctx.emit(args[1])})`);

  // Comparison operators - type generalization handles most combinations
  // Date/datetime equality needs special toMillis comparison
  const temporalTypes = [Types.date, Types.datetime];
  for (const leftType of temporalTypes) {
    for (const rightType of temporalTypes) {
      jsLib.register('eq', [leftType, rightType], (args, ctx) =>
        `${ctx.emit(args[0])}.toMillis() === ${ctx.emit(args[1])}.toMillis()`);
      jsLib.register('neq', [leftType, rightType], (args, ctx) =>
        `${ctx.emit(args[0])}.toMillis() !== ${ctx.emit(args[1])}.toMillis()`);
    }
  }

  // Duration equality needs milliseconds comparison
  jsLib.register('eq', [Types.duration, Types.duration], (args, ctx) =>
    `${ctx.emit(args[0])}.toMillis() === ${ctx.emit(args[1])}.toMillis()`);
  jsLib.register('neq', [Types.duration, Types.duration], (args, ctx) =>
    `${ctx.emit(args[0])}.toMillis() !== ${ctx.emit(args[1])}.toMillis()`);

  // Numeric/boolean/string equality uses native operators
  const primitiveTypes = [Types.int, Types.float, Types.bool, Types.string];
  for (const leftType of primitiveTypes) {
    for (const rightType of primitiveTypes) {
      jsLib.register('eq', [leftType, rightType], simpleBinaryOp('=='));
      jsLib.register('neq', [leftType, rightType], simpleBinaryOp('!='));
    }
  }
  // A typed ordering is native: both operands are known to be numbers or strings.
  // Other pairs stay on the guarded helpers below.
  for (const [op, name] of [['<', 'lt'], ['>', 'gt'], ['<=', 'lte'], ['>=', 'gte']] as const) {
    for (const leftType of [Types.int, Types.float]) {
      for (const rightType of [Types.int, Types.float]) {
        jsLib.register(name, [leftType, rightType], simpleBinaryOp(op));
      }
    }
    jsLib.register(name, [Types.string, Types.string], simpleBinaryOp(op));
  }

  // All other comparisons use native JS operators
  jsLib.register('lt', [Types.any, Types.any], helperCall('kLt'));
  jsLib.register('gt', [Types.any, Types.any], helperCall('kGt'));
  jsLib.register('lte', [Types.any, Types.any], helperCall('kLte'));
  jsLib.register('gte', [Types.any, Types.any], helperCall('kGte'));
  // Fallback for unknown types - needs helper for duration/date comparison
  jsLib.register('eq', [Types.any, Types.any], helperCall('kEq'));
  jsLib.register('neq', [Types.any, Types.any], helperCall('kNeq'));

  // Logical operators
  jsLib.register('and', [Types.any, Types.any], simpleBinaryOp('&&'));
  jsLib.register('or', [Types.any, Types.any], simpleBinaryOp('||'));

  // Unary operators - only for known types, unknown falls through to elo.* fallback
  for (const t of [Types.int, Types.float]) {
    jsLib.register('neg', [t], (args, ctx) => {
      const operand = ctx.emit(args[0]);
      return prefixSign('-', operand, isNativeBinaryOp(args[0]));
    });
    jsLib.register('pos', [t], (args, ctx) => {
      const operand = ctx.emit(args[0]);
      return prefixSign('+', operand, isNativeBinaryOp(args[0]));
    });
  }

  jsLib.register('not', [Types.bool], (args, ctx) => {
    const operand = ctx.emit(args[0]);
    if (isNativeBinaryOp(args[0])) return `!(${operand})`;
    return `!${operand}`;
  });

  // Assert function - accept both bool and any (for dynamic expressions)
  for (const conditionType of [Types.bool, Types.any]) {
    jsLib.register('assert', [conditionType], (args, ctx) => {
      const condition = ctx.emit(args[0]);
      return `(function() { if (!(${condition})) throw new Error("Assertion failed"); return true; })()`;
    });
    jsLib.register('assert', [conditionType, Types.string], (args, ctx) => {
      const condition = ctx.emit(args[0]);
      const message = ctx.emit(args[1]);
      return `(function() { if (!(${condition})) throw new Error(${message}); return true; })()`;
    });
  }

  // AssertFails - expects a function to throw when called
  jsLib.register('assertFails', [Types.fn], (args, ctx) => {
    const fn = ctx.emit(args[0]);
    return `(function() { try { (${fn})(); throw new Error("Expected error but none thrown"); } catch(e) { if (e.message === "Expected error but none thrown") throw e; return true; } })()`;
  });

  // Array functions
  jsLib.register('length', [Types.array], (args, ctx) => `${ctx.emit(args[0])}.length`);
  jsLib.register('count', [Types.array], (args, ctx) => `${ctx.emit(args[0])}.length`);
  jsLib.register('at', [Types.array, Types.int], (args, ctx) => {
    // A bare `x[k]` is only safe when `k` is a compile-time integer: a literal
    // can never name a meta-property, so it cannot walk the prototype chain.
    // A *runtime-supplied* index is not guaranteed to be an integer even when
    // the checker typed it `Int` — a declared `--input-type` (or any schema
    // coercion) is not enforced at runtime, and `_.i` reads the raw value — so
    // a string key such as 'constructor' would reach the host. Route anything
    // but a literal index through kAt, which indexes only a real array, by an
    // integer. See the "typed at() sandbox escape under --optimize" test.
    if (args[1].type === 'int_literal') {
      return `(${ctx.emit(args[0])}[${ctx.emit(args[1])}] ?? null)`;
    }
    ctx.requireHelper('kAt');
    return `kAt(${ctx.emit(args[0])}, ${ctx.emit(args[1])})`;
  });
  // Dynamic fallback: when the operand types are not statically known, a bare
  // `x[k]` would let a string key ('constructor', ...) walk the prototype
  // chain. kAt indexes only a real array, by an integer — a sandbox guard.
  jsLib.register('at', [Types.any, Types.any], helperCall('kAt'));
  jsLib.register('first', [Types.array], (args, ctx) =>
    `(${ctx.emit(args[0])}[0] ?? null)`);
  jsLib.register('last', [Types.array], (args, ctx) =>
    `(a => a[a.length - 1] ?? null)(${ctx.emit(args[0])})`);
  jsLib.register('isEmpty', [Types.array], (args, ctx) =>
    `(${ctx.emit(args[0])}.length === 0)`);
  // Helper for method calls with arguments - wraps receiver in parens if needed
  const wrapReceiver = (args: IRExpr[], ctx: { emit: (e: IRExpr) => string }) => {
    const operand = ctx.emit(args[0]);
    return isNativeBinaryOp(args[0]) ? `(${operand})` : operand;
  };

  // The fallback for a receiver or a needle whose type is not known, as well
  // as the list case: `.includes` reads a string and a list alike.
  jsLib.register('contains', [Types.array, Types.any], (args, ctx) =>
    `${wrapReceiver(args, ctx)}.includes(${ctx.emit(args[1])})`);
  jsLib.register('sort', [Types.array], (args, ctx) =>
    `[...${ctx.emit(args[0])}].sort((a, b) => a < b ? -1 : a > b ? 1 : 0)`);
  jsLib.register('min', [Types.array], (args, ctx) =>
    `(a => a.length === 0 ? null : a.reduce((x, y) => x < y ? x : y))(${ctx.emit(args[0])})`);
  jsLib.register('max', [Types.array], (args, ctx) =>
    `(a => a.length === 0 ? null : a.reduce((x, y) => x > y ? x : y))(${ctx.emit(args[0])})`);
  // Two-argument form: clamping one value against one bound should not build
  // a list to look at two numbers.
  for (const l of [Types.int, Types.float]) {
    for (const r of [Types.int, Types.float]) {
      jsLib.register('min', [l, r], fnCall('Math.min'));
      jsLib.register('max', [l, r], fnCall('Math.max'));
    }
  }
  // Math.min coerces to number, so it answers NaN — serialised as null — on
  // anything that is not numeric. When a type is not statically known, compare
  // instead, exactly as the list form does.
  jsLib.register('min', [Types.any, Types.any], helperCall('kMin2'));
  jsLib.register('max', [Types.any, Types.any], helperCall('kMax2'));
  jsLib.register('sum', [Types.array], (args, ctx) =>
    `${ctx.emit(args[0])}.reduce((a, b) => a + b, 0)`);
  jsLib.register('avg', [Types.array], (args, ctx) =>
    `(a => a.length === 0 ? null : a.reduce((x, y) => x + y, 0) / a.length)(${ctx.emit(args[0])})`);
  jsLib.register('sum', [Types.array, Types.any], (args, ctx) => {
    ctx.requireHelper('kAdd');
    return `${ctx.emit(args[0])}.reduce(kAdd, ${ctx.emit(args[1])})`;
  });

  // Array iteration functions (register for both array and any to support dynamic types)
  for (const t of [Types.array, Types.any]) {
    jsLib.register('map', [t, Types.fn], (args, ctx) =>
      `${ctx.emit(args[0])}.map(${fnArg(args[1], ctx)})`);
    jsLib.register('filter', [t, Types.fn], (args, ctx) =>
      `${ctx.emit(args[0])}.filter(${fnArg(args[1], ctx)})`);
    jsLib.register('reduce', [t, Types.any, Types.fn], (args, ctx) =>
      `${ctx.emit(args[0])}.reduce(${fnArg(args[2], ctx)}, ${ctx.emit(args[1])})`);
    jsLib.register('any', [t, Types.fn], (args, ctx) =>
      `${ctx.emit(args[0])}.some(${fnArg(args[1], ctx)})`);
    jsLib.register('all', [t, Types.fn], (args, ctx) =>
      `${ctx.emit(args[0])}.every(${fnArg(args[1], ctx)})`);
    jsLib.register('find', [t, Types.fn], (args, ctx) =>
      `(${ctx.emit(args[0])}.find(${fnArg(args[1], ctx)}) ?? null)`);
    jsLib.register('sortBy', [t, Types.fn], (args, ctx) => {
      if (args[1].type === 'datapath') {
        ctx.requireHelper('kFetch');
        return `[...${ctx.emit(args[0])}].sort((a, b) => { const ka = kFetch(a, ${ctx.emit(args[1])}), kb = kFetch(b, ${ctx.emit(args[1])}); return ka < kb ? -1 : ka > kb ? 1 : 0; })`;
      }
      return `((f, a) => [...a].sort((x, y) => { const ka = f(x), kb = f(y); return ka < kb ? -1 : ka > kb ? 1 : 0; }))(${fnArg(args[1], ctx)}, ${ctx.emit(args[0])})`;
    });
  }

  // String functions (register for both string and any to support lambdas with unknown types)
  // Helper to wrap binary expressions in parentheses for method calls
  const methodCall = (method: string) => (args: IRExpr[], ctx: { emit: (e: IRExpr) => string }) => {
    const operand = ctx.emit(args[0]);
    // An integer literal needs the parentheses too: in `42.toUpperCase()`,
    // JavaScript reads the dot as a decimal point and fails to parse.
    const ambiguous = isNativeBinaryOp(args[0]) || args[0].type === 'int_literal';
    if (ambiguous) return `(${operand})${method}`;
    return `${operand}${method}`;
  };

  // An untyped length counts a text or a list and refuses anything else: a
  // library object has a `length` of its own, which is not the Elo one.
  jsLib.register('length', [Types.any], helperCall('kLength'));
  for (const t of [Types.string, Types.any]) {
    if (t === Types.string) jsLib.register('length', [t], methodCall('.length'));
    jsLib.register('upper', [t], methodCall('.toUpperCase()'));
    jsLib.register('lower', [t], methodCall('.toLowerCase()'));
    jsLib.register('trim', [t], methodCall('.trim()'));
    jsLib.register('trimStart', [t], methodCall('.trimStart()'));
    jsLib.register('trimEnd', [t], methodCall('.trimEnd()'));
  }
  // String functions with two args (register for string and any)
  for (const t of [Types.string, Types.any]) {
    jsLib.register('startsWith', [t, Types.string], (args, ctx) =>
      `${wrapReceiver(args, ctx)}.startsWith(${ctx.emit(args[1])})`);
    jsLib.register('endsWith', [t, Types.string], (args, ctx) =>
      `${wrapReceiver(args, ctx)}.endsWith(${ctx.emit(args[1])})`);
    jsLib.register('contains', [t, Types.string], (args, ctx) =>
      `${wrapReceiver(args, ctx)}.includes(${ctx.emit(args[1])})`);
    jsLib.register('concat', [t, Types.string], (args, ctx) =>
      `${wrapReceiver(args, ctx)}.concat(${ctx.emit(args[1])})`);
    jsLib.register('indexOf', [t, Types.string], (args, ctx) =>
      `(i => i === -1 ? null : i)(${wrapReceiver(args, ctx)}.indexOf(${ctx.emit(args[1])}))`);
    jsLib.register('isEmpty', [t], (args, ctx) =>
      `(${wrapReceiver(args, ctx)}.length === 0)`);
    jsLib.register('isBlank', [t], (args, ctx) =>
      `(${wrapReceiver(args, ctx)}.trim().length === 0)`);
  }
  // `reverse` is the one name in this group whose String emission is wrong for
  // a list: `[1, 2].split` is not a function. So it is registered for String
  // only, and the unknown type goes through a helper that looks at the value.
  // The other names here happen to coincide on both (`.length`, `.includes`).
  jsLib.register('reverse', [Types.string], (args, ctx) =>
    `${wrapReceiver(args, ctx)}.split('').reverse().join('')`);
  jsLib.register('reverse', [Types.any], helperCall('kReverse'));

  // String functions with three args
  for (const t of [Types.string, Types.any]) {
    jsLib.register('substring', [t, Types.int, Types.int], (args, ctx) => {
      const s = wrapReceiver(args, ctx);
      const start = ctx.emit(args[1]);
      const len = ctx.emit(args[2]);
      return `${s}.substring(${start}, ${start} + ${len})`;
    });
    jsLib.register('slice', [t, Types.int, Types.int], (args, ctx) =>
      `${wrapReceiver(args, ctx)}.slice(${ctx.emit(args[1])}, ${ctx.emit(args[2])})`);
    // Elo replace is *literal*. A string replacement passed to
    // String.prototype.replace/replaceAll interprets $&, $', $`, $n — so a
    // replacement of `$'` ("text after the match") expands the output
    // superlinearly. A function replacement returns the string verbatim, so
    // no `$` pattern is honoured.
    jsLib.register('replace', [t, Types.string, Types.string], (args, ctx) =>
      `${wrapReceiver(args, ctx)}.replace(${ctx.emit(args[1])}, () => (${ctx.emit(args[2])}))`);
    jsLib.register('replaceAll', [t, Types.string, Types.string], (args, ctx) =>
      `${wrapReceiver(args, ctx)}.replaceAll(${ctx.emit(args[1])}, () => (${ctx.emit(args[2])}))`);
    jsLib.register('padStart', [t, Types.int, Types.string], (args, ctx) => {
      ctx.requireHelper('kPad');
      return `kPad(${wrapReceiver(args, ctx)}, ${ctx.emit(args[1])}, ${ctx.emit(args[2])}, true)`;
    });
    jsLib.register('padEnd', [t, Types.int, Types.string], (args, ctx) => {
      ctx.requireHelper('kPad');
      return `kPad(${wrapReceiver(args, ctx)}, ${ctx.emit(args[1])}, ${ctx.emit(args[2])}, false)`;
    });
  }

  // Numeric functions
  // For int, round/floor/ceil are identity operations (optimization)
  // For float and any, use Math.x (which also works correctly for ints)
  jsLib.register('abs', [Types.int], fnCall('Math.abs'));
  jsLib.register('abs', [Types.float], fnCall('Math.abs'));
  jsLib.register('round', [Types.int], identity());
  // Math.round sends halves toward +Infinity: Math.round(-2.5) is -2. Elo
  // rounds halves away from zero, like Ruby and PostgreSQL do natively.
  jsLib.register('round', [Types.float], helperCall('kRound'));
  jsLib.register('round', [Types.any], helperCall('kRound'));
  for (const t of [Types.int, Types.float, Types.any]) {
    jsLib.register('round', [t, Types.int], helperCall('kRoundTo'));
  }
  jsLib.register('floor', [Types.int], identity());
  jsLib.register('floor', [Types.float], fnCall('Math.floor'));
  jsLib.register('floor', [Types.any], fnCall('Math.floor')); // Safe for any numeric type
  // A helper on every path: Math.sqrt answers NaN for a negative number.
  for (const t of [Types.int, Types.float, Types.any]) jsLib.register('sqrt', [t], helperCall('kSqrt'));
  jsLib.register('ceil', [Types.int], identity());
  jsLib.register('ceil', [Types.float], fnCall('Math.ceil'));
  jsLib.register('ceil', [Types.any], fnCall('Math.ceil')); // Safe for any numeric type
  // 32-bit operations, through helpers on every path: a bare
  // bitwise operator would coerce a runtime value the declared type only promises.
  for (const t of [Types.int, Types.any]) {
    jsLib.register('u32', [t], helperCall('kU32'));
    jsLib.register('xor32', [t, t], helperCall('kXor32'));
    jsLib.register('and32', [t, t], helperCall('kAnd32'));
    jsLib.register('or32', [t, t], helperCall('kOr32'));
    jsLib.register('shl32', [t, t], helperCall('kShl32'));
    jsLib.register('shr32', [t, t], helperCall('kShr32'));
    jsLib.register('mul32', [t, t], helperCall('kMul32'));
  }

  // Duration unit conversion functions
  // Approximate units use standard conversions: 1y=365.25d, 1m=30.4375d, 1q=91.3125d
  jsLib.register('inYears', [Types.duration], (args, ctx) =>
    `(${ctx.emit(args[0])}.toMillis() / 31557600000)`);
  jsLib.register('inQuarters', [Types.duration], (args, ctx) =>
    `(${ctx.emit(args[0])}.toMillis() / 7889400000)`);
  jsLib.register('inMonths', [Types.duration], (args, ctx) =>
    `(${ctx.emit(args[0])}.toMillis() / 2629800000)`);
  jsLib.register('inWeeks', [Types.duration], (args, ctx) =>
    `(${ctx.emit(args[0])}.toMillis() / 604800000)`);
  jsLib.register('inDays', [Types.duration], (args, ctx) =>
    `(${ctx.emit(args[0])}.toMillis() / 86400000)`);
  jsLib.register('inHours', [Types.duration], (args, ctx) =>
    `(${ctx.emit(args[0])}.toMillis() / 3600000)`);
  jsLib.register('inMinutes', [Types.duration], (args, ctx) =>
    `(${ctx.emit(args[0])}.toMillis() / 60000)`);
  jsLib.register('inSeconds', [Types.duration], (args, ctx) =>
    `(${ctx.emit(args[0])}.toMillis() / 1000)`);

  // Temporal extraction functions
  jsLib.register('year', [Types.date], (args, ctx) => `${ctx.emit(args[0])}.year`);
  jsLib.register('year', [Types.datetime], (args, ctx) => `${ctx.emit(args[0])}.year`);
  jsLib.register('month', [Types.date], (args, ctx) => `${ctx.emit(args[0])}.month`);
  jsLib.register('month', [Types.datetime], (args, ctx) => `${ctx.emit(args[0])}.month`);
  jsLib.register('day', [Types.date], (args, ctx) => `${ctx.emit(args[0])}.day`);
  jsLib.register('day', [Types.datetime], (args, ctx) => `${ctx.emit(args[0])}.day`);
  jsLib.register('hour', [Types.datetime], (args, ctx) => `${ctx.emit(args[0])}.toUTC().hour`);
  jsLib.register('minute', [Types.datetime], (args, ctx) => `${ctx.emit(args[0])}.toUTC().minute`);

  // Runtime helpers for unknown types (dynamic dispatch)
  // These use kAdd, kSub, etc. helper functions that handle temporal/numeric operations at runtime
  jsLib.register('add', [Types.any, Types.any], helperCall('kAdd'));
  jsLib.register('sub', [Types.any, Types.any], helperCall('kSub'));
  jsLib.register('mul', [Types.any, Types.any], helperCall('kMul'));
  jsLib.register('div', [Types.any, Types.any], helperCall('kDiv'));
  jsLib.register('mod', [Types.any, Types.any], helperCall('kMod'));
  jsLib.register('pow', [Types.any, Types.any], helperCall('kPow'));

  // Unary operators for unknown types
  jsLib.register('neg', [Types.any], (args, ctx) => {
    ctx.requireHelper('kNeg');
    return `kNeg(${ctx.emit(args[0])})`;
  });
  // kPos refuses a non-number (see runtime.ts)
  jsLib.register('pos', [Types.any], (args, ctx) => {
    ctx.requireHelper('kPos');
    return `kPos(${ctx.emit(args[0])})`;
  });
  jsLib.register('not', [Types.any], (args, ctx) => {
    const operand = ctx.emit(args[0]);
    if (isNativeBinaryOp(args[0])) return `!(${operand})`;
    return `!${operand}`;
  });

  // Type introspection
  jsLib.register('typeOf', [Types.any], helperCall('kTypeOf'));

  // Null handling
  jsLib.register('isNull', [Types.any], helperCall('kIsNull'));
jsLib.register('isNotNull', [Types.any], (args, ctx) => {
  ctx.requireHelper('kIsNull');
  return `!kIsNull(${ctx.emit(args[0])})`;
});

  // Data path navigation
  jsLib.register('fetch', [Types.any, Types.fn], helperCall('kFetch'));
  jsLib.register('fetch', [Types.any, Types.string], (args, ctx) => {
    ctx.requireHelper('kFetch');
    const data = ctx.emit(args[0]);
    const key = ctx.emit(args[1]);
    return `kFetch(${data}, [${key}])`;
  });
  jsLib.register('fetch', [Types.any, Types.array], helperCall('kFetch'));
  jsLib.register('fetch', [Types.any, Types.object], helperCall('kFetchObject'));
  // With the path's type unknown, its runtime shape decides which form it is.
  // Without this the arity fallback took the path form for all four.
  jsLib.register('fetch', [Types.any, Types.any], helperCall('kFetchAny'));
  jsLib.register('patch', [Types.any, Types.fn, Types.any], helperCall('kPatch'));

  // Data merge functions
  jsLib.register('merge', [Types.any, Types.any], helperCall('kMerge'));
  jsLib.register('deepMerge', [Types.any, Types.any], helperCall('kDeepMerge'));

  // Error handling
  jsLib.register('fail', [Types.string], (args, ctx) => {
    const message = ctx.emit(args[0]);
    return `(function() { throw new Error(${message}); })()`;
  });

  // Type selectors (Finitio schemas - throw on failure)
  // Int - identity for int, truncate float, parse for string
  jsLib.register('chr', [Types.int], (args, ctx) => `String.fromCodePoint(${ctx.emit(args[0])})`);
  jsLib.register('Int', [Types.int], identity());
  jsLib.register('Int', [Types.float], (args, ctx) => `Math.trunc(${ctx.emit(args[0])})`);
  jsLib.register('Int', [Types.string], parserUnwrap('pInt'));
  // An untyped value may still be a Float, which Int() truncates — the schema
  // parser alone would refuse it, and the typed emission above does not.
  jsLib.register('Int', [Types.any], (args, ctx) => {
    ctx.requireHelper('kInt');
    return `kInt(${ctx.emit(args[0])})`;
  });

  // Float - identity for float/int, parse for string
  jsLib.register('Float', [Types.float], identity());
  jsLib.register('Float', [Types.int], identity()); // JS numbers are already floats
  jsLib.register('Float', [Types.string], parserUnwrap('pFloat'));
  jsLib.register('Float', [Types.any], parserUnwrap('pFloat'));

  // Bool - identity for bool, parse "true"/"false" for string
  jsLib.register('Bool', [Types.bool], identity());
  jsLib.register('Bool', [Types.string], parserUnwrap('pBool'));
  jsLib.register('Bool', [Types.any], parserUnwrap('pBool'));

  // Date - identity for date, parse ISO for string
  jsLib.register('Date', [Types.date], identity());
  jsLib.register('Date', [Types.string], parserUnwrap('pDate'));
  jsLib.register('Date', [Types.any], parserUnwrap('pDate'));

  // Datetime - identity for datetime, parse ISO for string
  jsLib.register('Datetime', [Types.datetime], identity());
  jsLib.register('Datetime', [Types.string], parserUnwrap('pDatetime'));
  jsLib.register('Datetime', [Types.any], parserUnwrap('pDatetime'));

  // Duration - identity for duration, parse ISO for string
  jsLib.register('Duration', [Types.duration], identity());
  jsLib.register('Duration', [Types.string], parserUnwrap('pDuration'));
  jsLib.register('Duration', [Types.any], parserUnwrap('pDuration'));

  // Interval - construct from object with start/end properties
  jsLib.register('Interval', [Types.interval], identity());
  jsLib.register('Interval', [Types.object], (args, ctx) => {
    const obj = args[0];
    if (obj.type === 'object_literal') {
      const startProp = obj.properties.find(p => p.key === 'start');
      const endProp = obj.properties.find(p => p.key === 'end');
      if (startProp && endProp) {
        return `Interval.fromDateTimes(${ctx.emit(startProp.value)}, ${ctx.emit(endProp.value)})`;
      }
    }
    const v = ctx.emit(args[0]);
    return `Interval.fromDateTimes(${v}.start, ${v}.end)`;
  });
  jsLib.register('Interval', [Types.any], (args, ctx) => {
    const v = ctx.emit(args[0]);
    return `Interval.fromDateTimes(${v}.start, ${v}.end)`;
  });

  // Interval accessors
  jsLib.register('start', [Types.interval], (args, ctx) => `${ctx.emit(args[0])}.start`);
  jsLib.register('end', [Types.interval], (args, ctx) => `${ctx.emit(args[0])}.end`);

  // Interval arithmetic
  // A helper, so each operand is written once (a nested union doubled per level).
  jsLib.register('union', [Types.interval, Types.interval], (args, ctx) => {
    ctx.requireHelper('kUnion');
    return `kUnion(${ctx.emit(args[0])}, ${ctx.emit(args[1])})`;
  });
  jsLib.register('intersection', [Types.interval, Types.interval], (args, ctx) => {
    ctx.requireHelper('kIntersection');
    return `kIntersection(${ctx.emit(args[0])}, ${ctx.emit(args[1])})`;
  });

  // Duration(Interval) - get the length of an interval
  jsLib.register('Duration', [Types.interval], (args, ctx) => {
    const v = ctx.emit(args[0]);
    return `${v}.end.diff(${v}.start)`;
  });

  // Data - identity for non-strings, parse JSON for strings
  jsLib.register('Data', [Types.array], identity());
  jsLib.register('Data', [Types.object], identity());
  jsLib.register('Data', [Types.string], parserUnwrap('pData'));
  jsLib.register('Data', [Types.any], parserUnwrap('pData'));

  // String - convert any value to string (Elo literal format for complex types)
  jsLib.register('String', [Types.string], identity());
  jsLib.register('String', [Types.int], (args, ctx) => `String(${ctx.emit(args[0])})`);
  jsLib.register('String', [Types.float], (args, ctx) => `String(${ctx.emit(args[0])})`);
  jsLib.register('String', [Types.bool], (args, ctx) => `String(${ctx.emit(args[0])})`);
  jsLib.register('String', [Types.null], (args, ctx) => `String(${ctx.emit(args[0])})`);
  jsLib.register('String', [Types.array], helperCall('kString'));
  jsLib.register('String', [Types.object], helperCall('kString'));
  // Not kString: that renders, and renders a string *quoted*. Reached with the
  // type unknown it has to convert, like `String:string` does. See kToString.
  jsLib.register('String', [Types.any], helperCall('kToString'));

  // List manipulation functions
  jsLib.register('reverse', [Types.array], (args, ctx) =>
    `[...${ctx.emit(args[0])}].reverse()`);
  jsLib.register('unique', [Types.array], (args, ctx) => {
    ctx.requireHelper('kEq');
    return `${ctx.emit(args[0])}.reduce((acc, x) => acc.some(y => kEq(x, y)) ? acc : [...acc, x], [])`;
  });
  jsLib.register('flat', [Types.array], (args, ctx) =>
    `${ctx.emit(args[0])}.flat()`);

  // Join list elements with separator
  for (const t of [Types.array, Types.any]) {
    jsLib.register('join', [t, Types.string], (args, ctx) =>
      `${ctx.emit(args[0])}.join(${ctx.emit(args[1])})`);
  }

  // Split string into list
  // Note: We use a wrapper to normalize empty string behavior across targets
  // JavaScript returns [''] for ''.split(','), but Ruby/SQL return []
  for (const t of [Types.string, Types.any]) {
    jsLib.register('split', [t, Types.string], (args, ctx) => {
      ctx.requireHelper('kSplit');
      return `kSplit(${ctx.emit(args[0])}, ${ctx.emit(args[1])})`;
    });
  }

  // Extract - pattern matching with mustache-style templates
  for (const t of [Types.string, Types.any]) {
    jsLib.register('extract', [t, Types.string], (args, ctx) => {
      const template = parseExtractTemplate((args[1] as { value: string }).value);
      const pattern = buildExtractPattern(template);
      const matchObj = template.fields.map((f, i) => `${f}: _m[${i + 1}]`).join(', ');
      const nullObj = template.fields.map(f => `${f}: null`).join(', ');
      // A JS regex literal /.../ is terminated by a line terminator as well as
      // by an unescaped `/`. escapeRegex already turns \n, \r and \t into escape
      // sequences, but U+2028 and U+2029 are *also* line terminators here (and
      // nowhere else — the other targets leave them as data), so a template
      // carrying one would close the literal early and emit a SyntaxError. Spell
      // them as \u escapes, which match the same character. See the
      // "extract-line-separator" reference fixture.
      const safePattern = pattern
        .replace(/\//g, '\\/')
        .replace(/\u2028/g, '\\u2028')
        .replace(/\u2029/g, '\\u2029');
      // A non-string input (null, a number) is no match, not a host TypeError.
      return `(function(s) { var _m = typeof s === 'string' ? s.match(/${safePattern}/) : null; return _m ? {${matchObj}} : {${nullObj}}; })(${ctx.emit(args[0])})`;
    });
  }

  // No fallback - unknown functions should fail at compile time
  // (StdLib.emit() will throw if no implementation is found)

  return jsLib;
}
