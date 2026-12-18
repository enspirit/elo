/**
 * Python stdlib binding for Elo
 *
 * This module defines how Elo IR functions are emitted as Python code.
 */

import { IRExpr } from '../ir';
import { Types } from '../types';
import { StdLib, identity, simpleBinaryOp, helperCall, needsGrouping, FunctionEmitter, EmitContext } from '../stdlib';
import { parseExtractTemplate, buildExtractPattern } from '../extract';

/**
 * Map IR function names to Python operators
 */
export const PYTHON_OP_MAP: Record<string, string> = {
  'add': '+', 'sub': '-', 'mul': '*', 'div': '/', 'mod': '%', 'pow': '**',
  'lt': '<', 'gt': '>', 'lte': '<=', 'gte': '>=',
  'eq': '==', 'neq': '!=', 'and': 'and', 'or': 'or',
};

/**
 * Check if a call will be emitted as a native Python binary operator
 */
export function isNativeBinaryOp(ir: IRExpr): boolean {
  if (ir.type !== 'call') return false;
  // Every operator of PYTHON_OP_MAP is registered with simpleBinaryOp, and
  // when an operand type is not statically known StdLib falls back to that
  // same implementation. Deciding on operand types instead would miss the
  // dynamic case and drop its parentheses: `12 * (x + y)` would compile to
  // `12 * x + y`. Ruby and SQL already decide on the operator alone.
  return PYTHON_OP_MAP[ir.fn] !== undefined && ir.argTypes.length === 2;
}

/**
 * Helper for Python method call that wraps binary expressions in parens.
 */
function pyMethod(method: string): FunctionEmitter<string> {
  return (args, ctx) => {
    const emitted = ctx.emit(args[0]);
    const needsParens = needsGrouping(args[0]);
    return needsParens ? `(${emitted}).${method}` : `${emitted}.${method}`;
  };
}

/**
 * Create the Python standard library binding
 */
/** A list function's block, checked to be a function at run time (kFn). */
function fnArg(e: IRExpr, ctx: EmitContext<string>): string {
  ctx.requireHelper('kFn');
  return `kFn(${ctx.emit(e)})`;
}

export function createPythonBinding(): StdLib<string> {
  const pyLib = new StdLib<string>();

  // Numeric arithmetic - native Python operators for known numeric types
  for (const leftType of [Types.int, Types.float]) {
    for (const rightType of [Types.int, Types.float]) {
      pyLib.register('add', [leftType, rightType], simpleBinaryOp('+'));
      pyLib.register('sub', [leftType, rightType], simpleBinaryOp('-'));
      pyLib.register('mul', [leftType, rightType], simpleBinaryOp('*'));
      pyLib.register('div', [leftType, rightType], simpleBinaryOp('/'));
      pyLib.register('mod', [leftType, rightType], simpleBinaryOp('%'));
      // Via kPow, not a bare `**`: the helper refuses a result whose bit length
      // would exceed the cap, so a short literal like `2 ^ 1e9` cannot build a
      // multi-gigabyte bignum. Matches the JavaScript target.
      pyLib.register('pow', [leftType, rightType], helperCall('kPow'));
    }
  }

  // String concatenation
  pyLib.register('add', [Types.string, Types.string], simpleBinaryOp('+'));

  // String repetition, length-bounded to prevent OOM
  pyLib.register('mul', [Types.string, Types.int], (args, ctx) => {
    ctx.requireHelper('kStrMul');
    return `kStrMul(${ctx.emit(args[0])}, ${ctx.emit(args[1])})`;
  });
  pyLib.register('mul', [Types.int, Types.string], (args, ctx) => {
    ctx.requireHelper('kStrMul');
    return `kStrMul(${ctx.emit(args[1])}, ${ctx.emit(args[0])})`;
  });

  // List concatenation
  pyLib.register('add', [Types.array, Types.array], simpleBinaryOp('+'));

  // Comparison operators - native for numeric types
  for (const leftType of [Types.int, Types.float]) {
    for (const rightType of [Types.int, Types.float]) {
      pyLib.register('lt', [leftType, rightType], simpleBinaryOp('<'));
      pyLib.register('gt', [leftType, rightType], simpleBinaryOp('>'));
      pyLib.register('lte', [leftType, rightType], simpleBinaryOp('<='));
      pyLib.register('gte', [leftType, rightType], simpleBinaryOp('>='));
      pyLib.register('eq', [leftType, rightType], simpleBinaryOp('=='));
      pyLib.register('neq', [leftType, rightType], simpleBinaryOp('!='));
    }
  }

  // String comparison
  pyLib.register('eq', [Types.string, Types.string], simpleBinaryOp('=='));
  pyLib.register('neq', [Types.string, Types.string], simpleBinaryOp('!='));

  // Boolean comparison
  pyLib.register('eq', [Types.bool, Types.bool], simpleBinaryOp('=='));
  pyLib.register('neq', [Types.bool, Types.bool], simpleBinaryOp('!='));

  // Logical operators
  pyLib.register('and', [Types.bool, Types.bool], simpleBinaryOp('and'));
  pyLib.register('or', [Types.bool, Types.bool], simpleBinaryOp('or'));

  // Unary operators. The operand must be parenthesised when it is itself a
  // binary operation, otherwise `-(a + b)` emits as `-a + b`.
  const unaryOp = (sign: string): FunctionEmitter<string> => (args, ctx) => {
    const operand = ctx.emit(args[0]);
    return isNativeBinaryOp(args[0]) ? `${sign}(${operand})` : `${sign}${operand}`;
  };
  pyLib.register('neg', [Types.int], unaryOp('-'));
  pyLib.register('neg', [Types.float], unaryOp('-'));
  // A typed positive sign is the identity on a number, as the untyped path
  // already emits it. Python's unary `+` is not part of the emitted grammar.
  pyLib.register('pos', [Types.int], identity());
  pyLib.register('pos', [Types.float], identity());
  pyLib.register('not', [Types.bool], (args, ctx) => {
    const emitted = ctx.emit(args[0]);
    // Always wrap in parens to ensure correct precedence (not has low precedence in Python)
    const needsParens = args[0].type === 'call';
    return needsParens ? `not (${emitted})` : `not ${emitted}`;
  });

  // Assert - uses helper that raises on failure
  pyLib.register('assert', [Types.bool], (args, ctx) => {
    ctx.requireHelper('kAssert');
    return `kAssert(${ctx.emit(args[0])})`;
  });
  pyLib.register('assert', [Types.bool, Types.string], (args, ctx) => {
    ctx.requireHelper('kAssert');
    return `kAssert(${ctx.emit(args[0])}, ${ctx.emit(args[1])})`;
  });

  // Fail
  pyLib.register('fail', [Types.string], (args, ctx) => {
    ctx.requireHelper('kFail');
    return `kFail(${ctx.emit(args[0])})`;
  });

  // assertFails - expects function to throw
  pyLib.register('assertFails', [Types.fn], (args, ctx) => {
    ctx.requireHelper('kAssertFails');
    const emitted = ctx.emit(args[0]);
    // If arg is already a lambda, pass it directly; otherwise wrap in lambda to defer
    if (args[0].type === 'lambda') {
      return `kAssertFails(${emitted})`;
    }
    return `kAssertFails(lambda: ${emitted})`;
  });

  // Numeric functions
  pyLib.register('abs', [Types.int], (args, ctx) => `abs(${ctx.emit(args[0])})`);
  pyLib.register('abs', [Types.float], (args, ctx) => `abs(${ctx.emit(args[0])})`);
  // Through kSqrt on every path: math.sqrt takes True as 1, and the helper
  // keeps the attribute out of the emitted code.
  for (const t of [Types.int, Types.float, Types.any]) pyLib.register('sqrt', [t], helperCall('kSqrt'));
  // Python's round() is banker's rounding: round(2.5) is 2. Elo rounds halves
  // away from zero, like Ruby and PostgreSQL do natively.
  pyLib.register('round', [Types.float], helperCall('kRound'));
  pyLib.register('round', [Types.int], identity());
  // kRound is correct for an integer too, so it is the all-types emission
  // rather than something the arity fallback happens to reach first.
  pyLib.register('round', [Types.any], helperCall('kRound'));
  for (const t of [Types.int, Types.float, Types.any]) {
    pyLib.register('round', [t, Types.int], helperCall('kRoundTo'));
  }
  pyLib.register('floor', [Types.float], (args, ctx) => {
    ctx.requireHelper('_import_math');
    return `math.floor(${ctx.emit(args[0])})`;
  });
  pyLib.register('floor', [Types.int], (args, ctx) => {
    ctx.requireHelper('_import_math');
    return `math.floor(${ctx.emit(args[0])})`;
  });
  // 32-bit operations, through helpers on every path: Python's bool
  // is an int, so `&` on true would not be refused.
  for (const t of [Types.int, Types.any]) {
    pyLib.register('u32', [t], helperCall('kU32'));
    pyLib.register('xor32', [t, t], helperCall('kXor32'));
    pyLib.register('and32', [t, t], helperCall('kAnd32'));
    pyLib.register('or32', [t, t], helperCall('kOr32'));
    pyLib.register('shl32', [t, t], helperCall('kShl32'));
    pyLib.register('shr32', [t, t], helperCall('kShr32'));
    pyLib.register('mul32', [t, t], helperCall('kMul32'));
  }
  pyLib.register('ceil', [Types.float], (args, ctx) => {
    ctx.requireHelper('_import_math');
    return `math.ceil(${ctx.emit(args[0])})`;
  });
  pyLib.register('ceil', [Types.int], (args, ctx) => {
    ctx.requireHelper('_import_math');
    return `math.ceil(${ctx.emit(args[0])})`;
  });

  // Equality/comparison with helpers for complex types
  pyLib.register('eq', [Types.array, Types.array], (args, ctx) => {
    ctx.requireHelper('kEq');
    return `kEq(${ctx.emit(args[0])}, ${ctx.emit(args[1])})`;
  });
  pyLib.register('neq', [Types.array, Types.array], (args, ctx) => {
    ctx.requireHelper('kEq');
    return `not kEq(${ctx.emit(args[0])}, ${ctx.emit(args[1])})`;
  });
  pyLib.register('eq', [Types.object, Types.object], (args, ctx) => {
    ctx.requireHelper('kEq');
    return `kEq(${ctx.emit(args[0])}, ${ctx.emit(args[1])})`;
  });
  pyLib.register('neq', [Types.object, Types.object], (args, ctx) => {
    ctx.requireHelper('kEq');
    return `not kEq(${ctx.emit(args[0])}, ${ctx.emit(args[1])})`;
  });

  // Null handling
  pyLib.register('isNull', [Types.any], (args, ctx) => `(${ctx.emit(args[0])} is None)`);
pyLib.register('isNotNull', [Types.any], (args, ctx) => `(${ctx.emit(args[0])} is not None)`);
  pyLib.register('eq', [Types.null, Types.null], simpleBinaryOp('=='));

  // Type introspection
  pyLib.register('typeOf', [Types.any], (args, ctx) => {
    ctx.requireHelper('kTypeOf');
    return `kTypeOf(${ctx.emit(args[0])})`;
  });

  // String functions
  // A receiver that is itself an expression keeps its parentheses: a method
  // call, a subscript and a slice all bind tighter than the operator that
  // built it, so `a + 'cd'.startswith(x)` is `a + ('cd'.startswith(x))`.
  const wrapReceiver = (args: IRExpr[], ctx: { emit: (e: IRExpr) => string }) => {
    const operand = ctx.emit(args[0]);
    return needsGrouping(args[0]) ? `(${operand})` : operand;
  };

  pyLib.register('length', [Types.string], (args, ctx) => `len(${ctx.emit(args[0])})`);
  pyLib.register('length', [Types.array], (args, ctx) => `len(${ctx.emit(args[0])})`);
  pyLib.register('count', [Types.array], (args, ctx) => `len(${ctx.emit(args[0])})`);
  pyLib.register('isEmpty', [Types.string], (args, ctx) => `(len(${ctx.emit(args[0])}) == 0)`);
  pyLib.register('isBlank', [Types.string], (args, ctx) => `(len(${wrapReceiver(args, ctx)}.strip()) == 0)`);
  pyLib.register('isEmpty', [Types.array], (args, ctx) => `(len(${ctx.emit(args[0])}) == 0)`);
  pyLib.register('contains', [Types.array, Types.any], (args, ctx) =>
    `(${ctx.emit(args[1])} in ${ctx.emit(args[0])})`);
  pyLib.register('sort', [Types.array], (args, ctx) =>
    `sorted(${ctx.emit(args[0])})`);
  pyLib.register('upper', [Types.string], pyMethod('upper()'));
  pyLib.register('lower', [Types.string], pyMethod('lower()'));
  pyLib.register('trim', [Types.string], pyMethod('strip()'));
  pyLib.register('trimStart', [Types.string], pyMethod('lstrip()'));
  pyLib.register('trimEnd', [Types.string], pyMethod('rstrip()'));
  pyLib.register('reverse', [Types.string], (args, ctx) => `${wrapReceiver(args, ctx)}[::-1]`);
  pyLib.register('startsWith', [Types.string, Types.string], (args, ctx) =>
    `${wrapReceiver(args, ctx)}.startswith(${ctx.emit(args[1])})`);
  pyLib.register('endsWith', [Types.string, Types.string], (args, ctx) =>
    `${wrapReceiver(args, ctx)}.endswith(${ctx.emit(args[1])})`);
  pyLib.register('contains', [Types.string, Types.string], (args, ctx) =>
    `(${ctx.emit(args[1])} in ${ctx.emit(args[0])})`);
  pyLib.register('indexOf', [Types.string, Types.string], (args, ctx) => {
    ctx.requireHelper('kIndexOf');
    return `kIndexOf(${ctx.emit(args[0])}, ${ctx.emit(args[1])})`;
  });
  pyLib.register('replace', [Types.string, Types.string, Types.string], (args, ctx) =>
    `${wrapReceiver(args, ctx)}.replace(${ctx.emit(args[1])}, ${ctx.emit(args[2])}, 1)`);
  pyLib.register('replaceAll', [Types.string, Types.string, Types.string], (args, ctx) =>
    `${wrapReceiver(args, ctx)}.replace(${ctx.emit(args[1])}, ${ctx.emit(args[2])})`);
  pyLib.register('split', [Types.string, Types.string], (args, ctx) => {
    ctx.requireHelper('kSplit');
    return `kSplit(${ctx.emit(args[0])}, ${ctx.emit(args[1])})`;
  });
  pyLib.register('substring', [Types.string, Types.int, Types.int], helperCall('kSubstring'));
  pyLib.register('slice', [Types.string, Types.int, Types.int], (args, ctx) =>
    `${wrapReceiver(args, ctx)}[${ctx.emit(args[1])}:${ctx.emit(args[2])}]`);
  pyLib.register('concat', [Types.string, Types.string], simpleBinaryOp('+'));
  pyLib.register('padStart', [Types.string, Types.int, Types.string], (args, ctx) => {
    ctx.requireHelper('kPad');
    return `kPad(${ctx.emit(args[0])}, ${ctx.emit(args[1])}, ${ctx.emit(args[2])}, True)`;
  });
  pyLib.register('padEnd', [Types.string, Types.int, Types.string], (args, ctx) => {
    ctx.requireHelper('kPad');
    return `kPad(${ctx.emit(args[0])}, ${ctx.emit(args[1])}, ${ctx.emit(args[2])}, False)`;
  });

  // Array functions
  pyLib.register('first', [Types.array], (args, ctx) => {
    ctx.requireHelper('kFirst');
    return `kFirst(${ctx.emit(args[0])})`;
  });
  pyLib.register('last', [Types.array], (args, ctx) => {
    ctx.requireHelper('kLast');
    return `kLast(${ctx.emit(args[0])})`;
  });
  pyLib.register('at', [Types.array, Types.int], (args, ctx) => {
    ctx.requireHelper('kAt');
    return `kAt(${ctx.emit(args[0])}, ${ctx.emit(args[1])})`;
  });
  // Dynamic fallback: index only a real list by an int (not bool), None
  // otherwise, so at() on untyped operands agrees with the other targets
  // instead of raising a TypeError on a string key.
  pyLib.register('at', [Types.any, Types.any], (args, ctx) =>
    `(lambda a, i: a[i] if isinstance(a, list) and isinstance(i, int) and not isinstance(i, bool) and 0 <= i < len(a) else None)(${ctx.emit(args[0])}, ${ctx.emit(args[1])})`);
  pyLib.register('min', [Types.array], (args, ctx) =>
    `(lambda a: min(a) if a else None)(${ctx.emit(args[0])})`);
  pyLib.register('max', [Types.array], (args, ctx) =>
    `(lambda a: max(a) if a else None)(${ctx.emit(args[0])})`);
  for (const l of [Types.int, Types.float, Types.any]) {
    for (const r of [Types.int, Types.float, Types.any]) {
      pyLib.register('min', [l, r], (args, ctx) => `min(${ctx.emit(args[0])}, ${ctx.emit(args[1])})`);
      pyLib.register('max', [l, r], (args, ctx) => `max(${ctx.emit(args[0])}, ${ctx.emit(args[1])})`);
    }
  }
  pyLib.register('sum', [Types.array], (args, ctx) =>
    `sum(${ctx.emit(args[0])})`);
  pyLib.register('avg', [Types.array], (args, ctx) =>
    `(lambda a: None if not a else sum(a) / len(a))(${ctx.emit(args[0])})`);
  pyLib.register('sum', [Types.array, Types.any], (args, ctx) => {
    ctx.requireHelper('_import_functools');
    ctx.requireHelper('kAdd');
    return `functools.reduce(kAdd, ${ctx.emit(args[0])}, ${ctx.emit(args[1])})`;
  });
  pyLib.register('reverse', [Types.array], (args, ctx) =>
    `list(reversed(${ctx.emit(args[0])}))`);
  // Slicing reverses a string and a list alike, so it is the one emission that
  // works when the type is unknown. Declared here rather than next to the
  // String implementation so the three sit together.
  pyLib.register('reverse', [Types.any], (args, ctx) => `${ctx.emit(args[0])}[::-1]`);
  pyLib.register('unique', [Types.array], (args, ctx) => {
    ctx.requireHelper('kEq');
    const arr = ctx.emit(args[0]);
    return `(lambda a: [x for i, x in enumerate(a) if not any(kEq(x, a[j]) for j in range(i))])(${arr})`;
  });
  // One level deep, and an element that is not a list passes through — which is
  // what `.flat()` does on JavaScript and `.flatten(1)` on Ruby. Iterating
  // every element unconditionally made `flat([1, 2])` raise "'int' object is
  // not iterable" where the other three targets answer `[1, 2]`.
  pyLib.register('flat', [Types.array], (args, ctx) =>
    `[x for sub in ${ctx.emit(args[0])} for x in (sub if isinstance(sub, list) else [sub])]`);
  pyLib.register('join', [Types.array, Types.string], (args, ctx) =>
    `${ctx.emit(args[1])}.join(${ctx.emit(args[0])})`);

  // Array iteration
  pyLib.register('map', [Types.array, Types.fn], (args, ctx) =>
    `list(map(${fnArg(args[1], ctx)}, ${ctx.emit(args[0])}))`);
  pyLib.register('filter', [Types.array, Types.fn], (args, ctx) =>
    `list(filter(${fnArg(args[1], ctx)}, ${ctx.emit(args[0])}))`);
  pyLib.register('reduce', [Types.array, Types.any, Types.fn], (args, ctx) => {
    ctx.requireHelper('_import_functools');
    return `functools.reduce(${fnArg(args[2], ctx)}, ${ctx.emit(args[0])}, ${ctx.emit(args[1])})`;
  });
  pyLib.register('any', [Types.array, Types.fn], (args, ctx) =>
    `any(map(${fnArg(args[1], ctx)}, ${ctx.emit(args[0])}))`);
  pyLib.register('all', [Types.array, Types.fn], (args, ctx) =>
    `all(map(${fnArg(args[1], ctx)}, ${ctx.emit(args[0])}))`);
  pyLib.register('find', [Types.array, Types.fn], (args, ctx) =>
    `next(filter(${fnArg(args[1], ctx)}, ${ctx.emit(args[0])}), None)`);
  pyLib.register('sortBy', [Types.array, Types.fn], (args, ctx) =>
    `sorted(${ctx.emit(args[0])}, key=${fnArg(args[1], ctx)})`);

  // Data/object functions
  pyLib.register('merge', [Types.object, Types.object], (args, ctx) =>
    `({**${ctx.emit(args[0])}, **${ctx.emit(args[1])}})`);
  pyLib.register('deepMerge', [Types.object, Types.object], (args, ctx) => {
    ctx.requireHelper('kDeepMerge');
    return `kDeepMerge(${ctx.emit(args[0])}, ${ctx.emit(args[1])})`;
  });

  // Fetch
  pyLib.register('fetch', [Types.any, Types.fn], (args, ctx) => {
    ctx.requireHelper('kFetch');
    return `kFetch(${ctx.emit(args[0])}, ${ctx.emit(args[1])})`;
  });
  pyLib.register('fetch', [Types.any, Types.string], (args, ctx) => {
    ctx.requireHelper('kFetch');
    return `kFetch(${ctx.emit(args[0])}, [${ctx.emit(args[1])}])`;
  });
  pyLib.register('fetch', [Types.any, Types.array], (args, ctx) => {
    ctx.requireHelper('kFetch');
    return `kFetch(${ctx.emit(args[0])}, ${ctx.emit(args[1])})`;
  });
  pyLib.register('fetch', [Types.any, Types.object], (args, ctx) => {
    ctx.requireHelper('kFetchObject');
    return `kFetchObject(${ctx.emit(args[0])}, ${ctx.emit(args[1])})`;
  });
  // With the path's type unknown, its runtime shape decides which form it is.
  // Without this the arity fallback took the path form for all four.
  pyLib.register('fetch', [Types.any, Types.any], (args, ctx) => {
    ctx.requireHelper('kFetchAny');
    return `kFetchAny(${ctx.emit(args[0])}, ${ctx.emit(args[1])})`;
  });

  // Patch
  pyLib.register('patch', [Types.any, Types.any, Types.any], (args, ctx) => {
    ctx.requireHelper('kPatch');
    return `kPatch(${ctx.emit(args[0])}, ${ctx.emit(args[1])}, ${ctx.emit(args[2])})`;
  });

  // Temporal nullary functions
  pyLib.register('today', [], (_args, ctx) => {
    ctx.requireHelper('_elo_dt_helpers');
    return `_elo_dt(_dt.datetime.now().year, _dt.datetime.now().month, _dt.datetime.now().day)`;
  });
  pyLib.register('now', [], (_args, _ctx) => `_dt.datetime.now()`);
  pyLib.register('bot', [], (_args, ctx) => {
    ctx.requireHelper('_elo_dt_helpers');
    return `_elo_dt(1, 1, 1)`;
  });
  pyLib.register('eot', [], (_args, ctx) => {
    ctx.requireHelper('_elo_dt_helpers');
    return `_elo_dt(9999, 12, 31, 23, 59, 59)`;
  });

  // Period boundary functions
  const periodBoundaries = [
    'start_of_day', 'end_of_day', 'start_of_week', 'end_of_week',
    'start_of_month', 'end_of_month', 'start_of_quarter', 'end_of_quarter',
    'start_of_year', 'end_of_year',
  ];
  const camelToSnakeMap: Record<string, string> = {
    'startOfDay': 'start_of_day',
    'endOfDay': 'end_of_day',
    'startOfWeek': 'start_of_week',
    'endOfWeek': 'end_of_week',
    'startOfMonth': 'start_of_month',
    'endOfMonth': 'end_of_month',
    'startOfQuarter': 'start_of_quarter',
    'endOfQuarter': 'end_of_quarter',
    'startOfYear': 'start_of_year',
    'endOfYear': 'end_of_year',
  };

  for (const fn of periodBoundaries) {
    pyLib.register(fn, [Types.datetime], (args, ctx) => {
      ctx.requireHelper('_elo_dt_helpers');
      return `_elo_${fn}(${ctx.emit(args[0])})`;
    });
  }
  for (const [fn, snakeFn] of Object.entries(camelToSnakeMap)) {
    for (const t of [Types.date, Types.datetime]) {
      pyLib.register(fn, [t], (args, ctx) => {
        ctx.requireHelper('_elo_dt_helpers');
        return `_elo_${snakeFn}(${ctx.emit(args[0])})`;
      });
    }
  }

  // Temporal extraction
  for (const t of [Types.date, Types.datetime]) {
    pyLib.register('year', [t], (args, ctx) => `${ctx.emit(args[0])}.year`);
    pyLib.register('month', [t], (args, ctx) => `${ctx.emit(args[0])}.month`);
    pyLib.register('day', [t], (args, ctx) => `${ctx.emit(args[0])}.day`);
  }
  pyLib.register('hour', [Types.datetime], (args, ctx) => `${ctx.emit(args[0])}.hour`);
  pyLib.register('minute', [Types.datetime], (args, ctx) => `${ctx.emit(args[0])}.minute`);

  // Duration conversion
  pyLib.register('inYears', [Types.duration], (args, ctx) => `${ctx.emit(args[0])}.in_years()`);
  pyLib.register('inQuarters', [Types.duration], (args, ctx) => `${ctx.emit(args[0])}.in_quarters()`);
  pyLib.register('inMonths', [Types.duration], (args, ctx) => `${ctx.emit(args[0])}.in_months()`);
  pyLib.register('inWeeks', [Types.duration], (args, ctx) => `${ctx.emit(args[0])}.in_weeks()`);
  pyLib.register('inDays', [Types.duration], (args, ctx) => `${ctx.emit(args[0])}.in_days()`);
  pyLib.register('inHours', [Types.duration], (args, ctx) => `${ctx.emit(args[0])}.in_hours()`);
  pyLib.register('inMinutes', [Types.duration], (args, ctx) => `${ctx.emit(args[0])}.in_minutes()`);
  pyLib.register('inSeconds', [Types.duration], (args, ctx) => `${ctx.emit(args[0])}.in_seconds()`);

  // Type selectors (casting)
  pyLib.register('chr', [Types.int], (args, ctx) => `chr(${ctx.emit(args[0])})`);
  pyLib.register('Int', [Types.any], (args, ctx) => `int(${ctx.emit(args[0])})`);
  pyLib.register('Float', [Types.any], (args, ctx) => `float(${ctx.emit(args[0])})`);
  pyLib.register('String', [Types.string], identity());
  pyLib.register('String', [Types.int], (args, ctx) => `str(${ctx.emit(args[0])})`);
  pyLib.register('String', [Types.float], (args, ctx) => `str(${ctx.emit(args[0])})`);
  // Not kString: that renders, and renders a string *quoted*. Reached with the
  // type unknown it has to convert, like `String:string` does. See kToString.
  pyLib.register('String', [Types.any], (args, ctx) => {
    ctx.requireHelper('kToString');
    return `kToString(${ctx.emit(args[0])})`;
  });
  pyLib.register('Bool', [Types.any], (args, ctx) => {
    ctx.requireHelper('kBool');
    return `kBool(${ctx.emit(args[0])})`;
  });
  pyLib.register('Data', [Types.any], (args, ctx) => {
    ctx.requireHelper('kData');
    return `kData(${ctx.emit(args[0])})`;
  });
  pyLib.register('Date', [Types.date], identity());
  pyLib.register('Date', [Types.any], (args, ctx) => {
    ctx.requireHelper('kParseDate');
    return `kParseDate(${ctx.emit(args[0])})`;
  });
  pyLib.register('Datetime', [Types.datetime], identity());
  pyLib.register('Datetime', [Types.any], (args, ctx) => {
    ctx.requireHelper('kParseDatetime');
    return `kParseDatetime(${ctx.emit(args[0])})`;
  });
  pyLib.register('Duration', [Types.duration], identity());
  pyLib.register('Duration', [Types.any], (args, ctx) => {
    ctx.requireHelper('kParseDuration');
    return `kParseDuration(${ctx.emit(args[0])})`;
  });

  // Interval - construct from object with start/end properties
  pyLib.register('Interval', [Types.interval], identity());
  pyLib.register('Interval', [Types.object], (args, ctx) => {
    ctx.requireHelper('_EloInterval');
    const obj = args[0];
    if (obj.type === 'object_literal') {
      const startProp = obj.properties.find(p => p.key === 'start');
      const endProp = obj.properties.find(p => p.key === 'end');
      if (startProp && endProp) {
        return `EloInterval(${ctx.emit(startProp.value)}, ${ctx.emit(endProp.value)})`;
      }
    }
    const v = ctx.emit(args[0]);
    return `EloInterval(${v}["start"], ${v}["end"])`;
  });
  pyLib.register('Interval', [Types.any], (args, ctx) => {
    ctx.requireHelper('_EloInterval');
    const v = ctx.emit(args[0]);
    return `EloInterval(${v}["start"], ${v}["end"])`;
  });

  // Interval accessors
  pyLib.register('start', [Types.interval], (args, ctx) => `${ctx.emit(args[0])}.start`);
  pyLib.register('end', [Types.interval], (args, ctx) => `${ctx.emit(args[0])}.end`);

  // Interval arithmetic
  pyLib.register('union', [Types.interval, Types.interval], (args, ctx) => {
    ctx.requireHelper('kUnion');
    return `kUnion(${ctx.emit(args[0])}, ${ctx.emit(args[1])})`;
  });
  pyLib.register('intersection', [Types.interval, Types.interval], (args, ctx) => {
    ctx.requireHelper('kIntersection');
    return `kIntersection(${ctx.emit(args[0])}, ${ctx.emit(args[1])})`;
  });

  // Duration(Interval) - get the length of an interval
  pyLib.register('Duration', [Types.interval], (args, ctx) => {
    ctx.requireHelper('_elo_duration');
    const v = ctx.emit(args[0]);
    return `EloDuration.from_timedelta(${v}.end - ${v}.start)`;
  });

  // Temporal equality - use kEq for datetime/duration comparisons
  pyLib.register('eq', [Types.datetime, Types.datetime], (args, ctx) => {
    ctx.requireHelper('kEq');
    return `kEq(${ctx.emit(args[0])}, ${ctx.emit(args[1])})`;
  });
  pyLib.register('neq', [Types.datetime, Types.datetime], (args, ctx) => {
    ctx.requireHelper('kEq');
    return `not kEq(${ctx.emit(args[0])}, ${ctx.emit(args[1])})`;
  });
  pyLib.register('eq', [Types.duration, Types.duration], (args, ctx) => `(${ctx.emit(args[0])} == ${ctx.emit(args[1])})`);
  pyLib.register('neq', [Types.duration, Types.duration], (args, ctx) => `(${ctx.emit(args[0])} != ${ctx.emit(args[1])})`);

  // Temporal comparison
  for (const t of [Types.datetime, Types.duration]) {
    pyLib.register('lt', [t, t], simpleBinaryOp('<'));
    pyLib.register('gt', [t, t], simpleBinaryOp('>'));
    pyLib.register('lte', [t, t], simpleBinaryOp('<='));
    pyLib.register('gte', [t, t], simpleBinaryOp('>='));
  }

  // Extract - pattern matching with mustache-style templates
  pyLib.register('extract', [Types.string, Types.string], (args, ctx) => {
    ctx.requireHelper('_import_re');
    const template = parseExtractTemplate((args[1] as { value: string }).value);
    const pattern = buildExtractPattern(template);
    // Escape single quotes for Python string
    const escapedPattern = pattern.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    const matchObj = template.fields.map((f, i) => `"${f}": _m.group(${i + 1})`).join(', ');
    const nullObj = template.fields.map(f => `"${f}": None`).join(', ');
    // A non-str input (None, an int) is no match, not a TypeError from re.
    return `(lambda s: (lambda _m: {${matchObj}} if _m else {${nullObj}})(re.search('${escapedPattern}', s) if isinstance(s, str) else None))(${ctx.emit(args[0])})`;
  });

  // Fallback for dynamic-typed operations
  // Dynamic operators: the signature to use when an operand type is not known
  // statically.
  //
  // These were a registerFallback, which looked equivalent and was not. The
  // fallback runs only after StdLib.lookup has exhausted generalization *and*
  // its arity fallback — and that arity fallback, when an argument is `any`,
  // returns the first registered implementation of the right name and arity.
  // So `add(Any, Duration)` found `add(Int, Int)` and emitted a bare `+`,
  // which raises at runtime because EloDuration defines `plus`, not `__add__`.
  // Registering them makes generalization find them first, which is what every
  // other target already does.
  pyLib.register('add', [Types.any, Types.any], helperCall('kAdd'));
  pyLib.register('sub', [Types.any, Types.any], helperCall('kSub'));
  pyLib.register('mul', [Types.any, Types.any], helperCall('kMul'));
  pyLib.register('div', [Types.any, Types.any], helperCall('kDiv'));
  pyLib.register('mod', [Types.any, Types.any], helperCall('kMod'));
  pyLib.register('pow', [Types.any, Types.any], helperCall('kPow'));
  pyLib.register('neg', [Types.any], helperCall('kNeg'));
  pyLib.register('pos', [Types.any], helperCall('kPos'));
  pyLib.register('eq', [Types.any, Types.any], helperCall('kEq'));
  pyLib.register('neq', [Types.any, Types.any], (args, ctx) => {
    ctx.requireHelper('kEq');
    return `not kEq(${args.map(a => ctx.emit(a)).join(', ')})`;
  });
  pyLib.register('lt', [Types.any, Types.any], (args, ctx) => `(${ctx.emit(args[0])} < ${ctx.emit(args[1])})`);
  pyLib.register('gt', [Types.any, Types.any], (args, ctx) => `(${ctx.emit(args[0])} > ${ctx.emit(args[1])})`);
  pyLib.register('lte', [Types.any, Types.any], (args, ctx) => `(${ctx.emit(args[0])} <= ${ctx.emit(args[1])})`);
  pyLib.register('gte', [Types.any, Types.any], (args, ctx) => `(${ctx.emit(args[0])} >= ${ctx.emit(args[1])})`);
  pyLib.register('and', [Types.any, Types.any], (args, ctx) => `(${ctx.emit(args[0])} and ${ctx.emit(args[1])})`);
  pyLib.register('or', [Types.any, Types.any], (args, ctx) => `(${ctx.emit(args[0])} or ${ctx.emit(args[1])})`);
  pyLib.register('not', [Types.any], (args, ctx) => {
    const emitted = ctx.emit(args[0]);
    return args[0].type === 'call' ? `not (${emitted})` : `not ${emitted}`;
  });

  return pyLib;
}
