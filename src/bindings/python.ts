/**
 * Python stdlib binding for Elo
 *
 * This module defines how Elo IR functions are emitted as Python code.
 */

import { digArg } from '../stdlib';
import { IRExpr, isNonZeroNumber, isNumber } from '../ir';
import { Types } from '../types';
import { StdLib, isDateTimeKind, needsGrouping, FunctionEmitter, EmitContext } from '../stdlib';
import * as py from '../compilers/python-code';
import { Python, PythonFunction, PythonMethod, PythonOperator, PythonProperty } from '../compilers/python-code';

/** `left op right`, each side parenthesised where the precedences ask. */
function simpleBinaryOp(operator: PythonOperator): FunctionEmitter<Python> {
  return (args, ctx) =>
    py.op(ctx.emit(args[0]), operator, ctx.emit(args[1]));
}

/** A call to a helper of the prelude, which the emission then needs. */
function helperCall(helperName: string): FunctionEmitter<Python> {
  return (args, ctx) => {
    ctx.requireHelper(helperName);
    return py.helperCall(helperName, ...args.map(a => ctx.emit(a)));
  };
}

/** A call to a listed function, of every operand in order. */
function fnCall(fn: PythonFunction): FunctionEmitter<Python> {
  return (args, ctx) => py.call(fn, ...args.map(a => ctx.emit(a)));
}

/** A listed attribute of the operand. */
function attribute(property: PythonProperty): FunctionEmitter<Python> {
  return (args, ctx) => py.property(ctx.emit(args[0]), property);
}

/**
 * A conversion that is a no-op. The operand keeps its grouping: returned bare,
 * `Float(a - b) / c` would emit as `a - b / c`.
 */
function identity(): FunctionEmitter<Python> {
  return (args, ctx) => {
    const emitted = ctx.emit(args[0]);
    return needsGrouping(args[0]) ? py.paren(emitted) : emitted;
  };
}

/** The receiver of a method or a subscript, grouped when it is an operation. */
function receiverOf(ir: IRExpr, ctx: EmitContext<Python>): Python {
  const emitted = ctx.emit(ir);
  return needsGrouping(ir) ? py.paren(emitted) : emitted;
}
import { parseExtractTemplate } from '../extract';

/**
 * Helper for Python method call that wraps binary expressions in parens.
 */
function pyMethod(method: PythonMethod): FunctionEmitter<Python> {
  return (args, ctx) => py.method(receiverOf(args[0], ctx), method, ...args.slice(1).map(a => ctx.emit(a)));
}

/**
 * Create the Python standard library binding
 */
/**
 * A function given to one of the library: checked to be one (kFn), and
 * counted each time it runs (kRun) unless it is written in place.
 */
function fnArg(e: IRExpr, ctx: EmitContext<Python>): Python {
  const helper = e.type === 'lambda' ? 'kFn' : 'kRun';
  ctx.requireHelper(helper);
  return py.helperCall(helper, ctx.emit(e));
}

export function createPythonBinding(): StdLib<Python> {
  const pyLib = new StdLib<Python>();

  // Numeric arithmetic - native Python operators for known numeric types
  for (const leftType of [Types.int, Types.float]) {
    for (const rightType of [Types.int, Types.float]) {
      // The helpers hold the answer to a whole number a float holds (kWhole).
      // Two numbers written in the program are one sum, of their size.
      pyLib.register('add', [leftType, rightType], (args, ctx) =>
        args.every(isNumber) ? simpleBinaryOp('+')(args, ctx) : helperCall('kPlus')(args, ctx));
      pyLib.register('sub', [leftType, rightType], (args, ctx) =>
        args.every(isNumber) ? simpleBinaryOp('-')(args, ctx) : helperCall('kMinus')(args, ctx));
      // The helper checks the size of the product: a whole number has no end
      // in Python. By a number written in the program too, as on Ruby.
      // Two numbers written in the program are one product, of their size.
      pyLib.register('mul', [leftType, rightType], (args, ctx) =>
        args.every(isNumber) ? simpleBinaryOp('*')(args, ctx) : helperCall('kTimes')(args, ctx));
      // By a number written in the program and not zero, the bare operator;
      // otherwise the helper, which refuses zero as an Elo failure.
      pyLib.register('div', [leftType, rightType], (args, ctx) =>
        isNonZeroNumber(args[1]) ? simpleBinaryOp('/')(args, ctx) : helperCall('kDiv')(args, ctx));
      pyLib.register('mod', [leftType, rightType], (args, ctx) =>
        isNonZeroNumber(args[1]) ? simpleBinaryOp('%')(args, ctx) : helperCall('kMod')(args, ctx));
      // Via kPow, not a bare `**`: the helper refuses a result whose bit length
      // would exceed the cap, so a short literal like `2 ^ 1e9` cannot build a
      // multi-gigabyte bignum. Matches the JavaScript target.
      pyLib.register('pow', [leftType, rightType], helperCall('kPow'));
    }
  }

  // String concatenation
  pyLib.register('add', [Types.string, Types.string], helperCall('kCat'));

  // String repetition, length-bounded to prevent OOM
  pyLib.register('mul', [Types.string, Types.int], (args, ctx) => {
    ctx.requireHelper('kStrMul');
    return py.helperCall('kStrMul', ctx.emit(args[0]), ctx.emit(args[1]));
  });
  pyLib.register('mul', [Types.int, Types.string], (args, ctx) => {
    ctx.requireHelper('kStrMul');
    return py.helperCall('kStrMul', ctx.emit(args[1]), ctx.emit(args[0]));
  });

  // List concatenation
  pyLib.register('add', [Types.array, Types.array], helperCall('kCat'));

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
  // A function per signature: the registry tells them apart by identity.
  const negative = (): FunctionEmitter<Python> => (args, ctx) => {
    const operand = ctx.emit(args[0]);
    return py.negative(operand);
  };
  pyLib.register('neg', [Types.int], negative());
  pyLib.register('neg', [Types.float], negative());
  pyLib.register('neg', [Types.duration], helperCall('kNeg'));
  // A typed positive sign is the identity on a number, as the untyped path
  // already emits it. Python's unary `+` is not part of the emitted grammar.
  pyLib.register('pos', [Types.int], identity());
  pyLib.register('pos', [Types.float], identity());
  pyLib.register('not', [Types.bool], (args, ctx) => {
    const emitted = ctx.emit(args[0]);
    // Always wrap in parens to ensure correct precedence (not has low precedence in Python)
    return py.not(args[0].type === 'call' ? py.paren(emitted) : emitted);
  });

  // Assert - uses helper that raises on failure
  pyLib.register('assert', [Types.bool], (args, ctx) => {
    ctx.requireHelper('kAssert');
    return py.helperCall('kAssert', ctx.emit(args[0]));
  });
  pyLib.register('assert', [Types.bool, Types.string], (args, ctx) => {
    ctx.requireHelper('kAssert');
    return py.helperCall('kAssert', ctx.emit(args[0]), py.thunk(ctx.emit(args[1])));
  });

  // Fail
  pyLib.register('fail', [Types.string], (args, ctx) => {
    ctx.requireHelper('kFail');
    return py.helperCall('kFail', ctx.emit(args[0]));
  });

  // assertFails - expects function to throw
  pyLib.register('assertFails', [Types.fn], (args, ctx) => {
    ctx.requireHelper('kAssertFails');
    return py.helperCall('kAssertFails', args[0].type === 'lambda' ? ctx.emit(args[0]) : fnArg(args[0], ctx));
  });

  // Numeric functions
  pyLib.register('abs', [Types.int], fnCall('abs'));
  pyLib.register('abs', [Types.float], fnCall('abs'));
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
    return py.call('math.floor', py.helperCall('kFinite', ctx.emit(args[0])));
  });
  pyLib.register('floor', [Types.int], (args, ctx) => {
    ctx.requireHelper('_import_math');
    return py.call('math.floor', py.helperCall('kFinite', ctx.emit(args[0])));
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
    return py.call('math.ceil', py.helperCall('kFinite', ctx.emit(args[0])));
  });
  pyLib.register('ceil', [Types.int], (args, ctx) => {
    ctx.requireHelper('_import_math');
    return py.call('math.ceil', py.helperCall('kFinite', ctx.emit(args[0])));
  });

  // Equality/comparison with helpers for complex types
  pyLib.register('eq', [Types.array, Types.array], (args, ctx) => {
    ctx.requireHelper('kEq');
    return py.helperCall('kEq', ctx.emit(args[0]), ctx.emit(args[1]));
  });
  pyLib.register('neq', [Types.array, Types.array], (args, ctx) => {
    ctx.requireHelper('kEq');
    return py.not(py.helperCall('kEq', ctx.emit(args[0]), ctx.emit(args[1])));
  });
  pyLib.register('eq', [Types.object, Types.object], (args, ctx) => {
    ctx.requireHelper('kEq');
    return py.helperCall('kEq', ctx.emit(args[0]), ctx.emit(args[1]));
  });
  pyLib.register('neq', [Types.object, Types.object], (args, ctx) => {
    ctx.requireHelper('kEq');
    return py.not(py.helperCall('kEq', ctx.emit(args[0]), ctx.emit(args[1])));
  });

  // Null handling
  pyLib.register('isNull', [Types.any], (args, ctx) => py.isNone(ctx.emit(args[0])));
pyLib.register('isNotNull', [Types.any], (args, ctx) => py.isNotNone(ctx.emit(args[0])));
  pyLib.register('eq', [Types.null, Types.null], simpleBinaryOp('=='));

  // Type introspection
  pyLib.register('typeOf', [Types.any], (args, ctx) => {
    ctx.requireHelper('kTypeOf');
    return py.helperCall('kTypeOf', ctx.emit(args[0]));
  });

  // String functions
  // A receiver that is itself an expression keeps its parentheses: a method
  // call, a subscript and a slice all bind tighter than the operator that
  // built it, so `a + 'cd'.startswith(x)` is `a + ('cd'.startswith(x))`.

  pyLib.register('length', [Types.string], fnCall('len'));
  pyLib.register('length', [Types.array], fnCall('len'));
  pyLib.register('count', [Types.array], fnCall('len'));
  pyLib.register('isEmpty', [Types.string], (args, ctx) => py.paren(py.op(py.call('len', ctx.emit(args[0])), '==', py.num(0))));
  pyLib.register('isBlank', [Types.string], (args, ctx) => py.paren(py.op(py.call('len', py.method(receiverOf(args[0], ctx), 'strip')), '==', py.num(0))));
  pyLib.register('isEmpty', [Types.array], (args, ctx) => py.paren(py.op(py.call('len', ctx.emit(args[0])), '==', py.num(0))));
  pyLib.register('contains', [Types.array, Types.any], helperCall('kContains'));
  pyLib.register('contains', [Types.any, Types.any], helperCall('kContains'));
  // What a list holds is never known when it runs, so its elements are compared
  // and added through the same helpers as two operands of unknown type.
  pyLib.register('sort', [Types.array], helperCall('kSort'));
  pyLib.register('upper', [Types.string], pyMethod('upper'));
  pyLib.register('lower', [Types.string], pyMethod('lower'));
  pyLib.register('trim', [Types.string], pyMethod('strip'));
  pyLib.register('trimStart', [Types.string], pyMethod('lstrip'));
  pyLib.register('trimEnd', [Types.string], pyMethod('rstrip'));
  pyLib.register('reverse', [Types.string], (args, ctx) => py.reversedOf(receiverOf(args[0], ctx)));
  pyLib.register('startsWith', [Types.string, Types.string], pyMethod('startswith'));
  pyLib.register('endsWith', [Types.string, Types.string], pyMethod('endswith'));
  // A search in a text is bounded, in the helpers: see MAX_SEARCH_COST.
  pyLib.register('contains', [Types.string, Types.string], helperCall('kContains'));
  pyLib.register('indexOf', [Types.string, Types.string], (args, ctx) => {
    ctx.requireHelper('kIndexOf');
    return py.helperCall('kIndexOf', ctx.emit(args[0]), ctx.emit(args[1]));
  });
  pyLib.register('replace', [Types.string, Types.string, Types.string], helperCall('kReplace'));
  // Bounded: n matches of a long replacement is a product of two inputs.
  pyLib.register('replaceAll', [Types.string, Types.string, Types.string], helperCall('kReplaceAll'));
  pyLib.register('split', [Types.string, Types.string], (args, ctx) => {
    ctx.requireHelper('kSplit');
    return py.helperCall('kSplit', ctx.emit(args[0]), ctx.emit(args[1]));
  });
  pyLib.register('substring', [Types.string, Types.int, Types.int], helperCall('kSubstring'));
  pyLib.register('slice', [Types.string, Types.int, Types.int], (args, ctx) =>
    py.slice(receiverOf(args[0], ctx), ctx.emit(args[1]), ctx.emit(args[2])));
  pyLib.register('concat', [Types.string, Types.string], helperCall('kCat'));
  pyLib.register('padStart', [Types.string, Types.int, Types.string], (args, ctx) => {
    ctx.requireHelper('kPad');
    return py.helperCall('kPad', ctx.emit(args[0]), ctx.emit(args[1]), ctx.emit(args[2]), py.keyword('True'));
  });
  pyLib.register('padEnd', [Types.string, Types.int, Types.string], (args, ctx) => {
    ctx.requireHelper('kPad');
    return py.helperCall('kPad', ctx.emit(args[0]), ctx.emit(args[1]), ctx.emit(args[2]), py.keyword('False'));
  });

  // Array functions
  pyLib.register('first', [Types.array], (args, ctx) => {
    ctx.requireHelper('kFirst');
    return py.helperCall('kFirst', ctx.emit(args[0]));
  });
  pyLib.register('last', [Types.array], (args, ctx) => {
    ctx.requireHelper('kLast');
    return py.helperCall('kLast', ctx.emit(args[0]));
  });
  pyLib.register('at', [Types.array, Types.int], (args, ctx) => {
    ctx.requireHelper('kAt');
    return py.helperCall('kAt', ctx.emit(args[0]), ctx.emit(args[1]));
  });
  // Dynamic fallback: index only a real list by an int (not bool), None
  // otherwise, so at() on untyped operands agrees with the other targets
  // instead of raising a TypeError on a string key.
  pyLib.register('at', [Types.any, Types.any], (args, ctx) =>
    py.elementOfAny(ctx.emit(args[0]), ctx.emit(args[1])));
  pyLib.register('min', [Types.array], helperCall('kMin'));
  pyLib.register('max', [Types.array], helperCall('kMax'));
  pyLib.register('min', [Types.any, Types.any], helperCall('kMin2'));
  pyLib.register('max', [Types.any, Types.any], helperCall('kMax2'));
  for (const l of [Types.int, Types.float]) {
    for (const r of [Types.int, Types.float]) {
      pyLib.register('min', [l, r], fnCall('min'));
      pyLib.register('max', [l, r], fnCall('max'));
    }
  }
  pyLib.register('sum', [Types.array], (args, ctx) => {
    ctx.requireHelper('kSum');
    return py.helperCall('kSum', ctx.emit(args[0]), py.num(0));
  });
  pyLib.register('avg', [Types.array], helperCall('kAvg'));
  pyLib.register('sum', [Types.array, Types.any], helperCall('kSum'));
  pyLib.register('reverse', [Types.array], (args, ctx) =>
    py.call('list', py.call('reversed', ctx.emit(args[0]))));
  // Slicing reverses a string and a list alike, so it is the one emission that
  // works when the type is unknown. Declared here rather than next to the
  // String implementation so the three sit together.
  pyLib.register('reverse', [Types.any], (args, ctx) => py.reversedOf(ctx.emit(args[0])));
  pyLib.register('unique', [Types.array], helperCall('kUnique'));
  // One level deep, and an element that is not a list passes through — which is
  // what `.flat()` does on JavaScript and `.flatten(1)` on Ruby. Iterating
  // every element unconditionally made `flat([1, 2])` raise "'int' object is
  // not iterable" where the other three targets answer `[1, 2]`.
  pyLib.register('flat', [Types.array], helperCall('kFlat'));
  pyLib.register('join', [Types.array, Types.string], helperCall('kJoin'));

  // Array iteration
  pyLib.register('map', [Types.array, Types.fn], (args, ctx) =>
    py.call('list', py.call('map', fnArg(args[1], ctx), ctx.emit(args[0]))));
  pyLib.register('filter', [Types.array, Types.fn], (args, ctx) =>
    py.call('list', py.call('filter', fnArg(args[1], ctx), ctx.emit(args[0]))));
  pyLib.register('reduce', [Types.array, Types.any, Types.fn], (args, ctx) => {
    ctx.requireHelper('_import_functools');
    return py.reduceOf(ctx.emit(args[0]), fnArg(args[2], ctx), ctx.emit(args[1]));
  });
  pyLib.register('any', [Types.array, Types.fn], (args, ctx) =>
    py.call('any', py.call('map', fnArg(args[1], ctx), ctx.emit(args[0]))));
  pyLib.register('all', [Types.array, Types.fn], (args, ctx) =>
    py.call('all', py.call('map', fnArg(args[1], ctx), ctx.emit(args[0]))));
  pyLib.register('find', [Types.array, Types.fn], (args, ctx) =>
    py.call('next', py.call('filter', fnArg(args[1], ctx), ctx.emit(args[0])), py.keyword('None')));
  pyLib.register('sortBy', [Types.array, Types.fn], (args, ctx) => {
    ctx.requireHelper('kSortBy');
    if (args[1].type === 'datapath') {
      ctx.requireHelper('kFetch');
      return py.helperCall('kSortBy', ctx.emit(args[0]), py.fetcher(ctx.emit(args[1]), ...digArg(ctx, py)));
    }
    return py.helperCall('kSortBy', ctx.emit(args[0]), fnArg(args[1], ctx));
  });

  // Data/object functions
  pyLib.register('merge', [Types.object, Types.object], (args, ctx) =>
    py.merged(ctx.emit(args[0]), ctx.emit(args[1])));
  pyLib.register('deepMerge', [Types.object, Types.object], (args, ctx) => {
    ctx.requireHelper('kDeepMerge');
    return py.helperCall('kDeepMerge', ctx.emit(args[0]), ctx.emit(args[1]));
  });

  // Fetch
  pyLib.register('fetch', [Types.any, Types.fn], (args, ctx) => {
    ctx.requireHelper('kFetch');
    return py.helperCall('kFetch', ctx.emit(args[0]), ctx.emit(args[1]), ...digArg(ctx, py));
  });
  pyLib.register('fetch', [Types.any, Types.string], (args, ctx) => {
    ctx.requireHelper('kFetch');
    return py.helperCall('kFetch', ctx.emit(args[0]), py.array([ctx.emit(args[1])]), ...digArg(ctx, py));
  });
  pyLib.register('fetch', [Types.any, Types.array], (args, ctx) => {
    ctx.requireHelper('kFetch');
    return py.helperCall('kFetch', ctx.emit(args[0]), ctx.emit(args[1]), ...digArg(ctx, py));
  });
  pyLib.register('fetch', [Types.any, Types.object], (args, ctx) => {
    ctx.requireHelper('kFetchObject');
    return py.helperCall('kFetchObject', ctx.emit(args[0]), ctx.emit(args[1]), ...digArg(ctx, py));
  });
  // With the path's type unknown, its runtime shape decides which form it is.
  // Without this the arity fallback took the path form for all four.
  pyLib.register('fetch', [Types.any, Types.any], (args, ctx) => {
    ctx.requireHelper('kFetchAny');
    return py.helperCall('kFetchAny', ctx.emit(args[0]), ctx.emit(args[1]), ...digArg(ctx, py));
  });

  // Patch
  pyLib.register('patch', [Types.any, Types.any, Types.any], (args, ctx) => {
    ctx.requireHelper('kPatch');
    return py.helperCall('kPatch', ctx.emit(args[0]), ctx.emit(args[1]), ctx.emit(args[2]));
  });

  // The clock is read in the timezone of the program, which a helper is given.
  pyLib.register('today', [], (_args, ctx) => {
    ctx.requireHelper('kToday');
    return py.helperCall('kToday', py.str(ctx.timezone));
  });
  pyLib.register('now', [], (_args, ctx) => {
    ctx.requireHelper('kNow');
    return py.helperCall('kNow', py.str(ctx.timezone));
  });
  pyLib.register('bot', [], (_args, ctx) => {
    ctx.requireHelper('_elo_dt_helpers');
    return py.call('_elo_dt', ...[1, 1, 1].map(py.num));
  });
  pyLib.register('eot', [], (_args, ctx) => {
    ctx.requireHelper('_elo_dt_helpers');
    return py.call('_elo_dt', ...[9999, 12, 31, 23, 59, 59].map(py.num));
  });

  // Period boundary functions
  const periodBoundaries = [
    'start_of_day', 'end_of_day', 'start_of_week', 'end_of_week',
    'start_of_month', 'end_of_month', 'start_of_quarter', 'end_of_quarter',
    'start_of_year', 'end_of_year',
  ] as const;
  const camelToSnakeMap: Record<string, typeof periodBoundaries[number]> = {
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

  const BOUNDARY_FUNCTIONS = {
    start_of_day: '_elo_start_of_day', end_of_day: '_elo_end_of_day',
    start_of_week: '_elo_start_of_week', end_of_week: '_elo_end_of_week',
    start_of_month: '_elo_start_of_month', end_of_month: '_elo_end_of_month',
    start_of_quarter: '_elo_start_of_quarter', end_of_quarter: '_elo_end_of_quarter',
    start_of_year: '_elo_start_of_year', end_of_year: '_elo_end_of_year',
  } as const;
  for (const fn of periodBoundaries) {
    pyLib.register(fn, [Types.datetime], (args, ctx) => {
      ctx.requireHelper('_elo_dt_helpers');
      return py.call(BOUNDARY_FUNCTIONS[fn], ctx.emit(args[0]));
    });
  }
  for (const [fn, snakeFn] of Object.entries(camelToSnakeMap)) {
    for (const t of [Types.date, Types.datetime]) {
      pyLib.register(fn, [t], (args, ctx) => {
        ctx.requireHelper('_elo_dt_helpers');
        return py.call(BOUNDARY_FUNCTIONS[snakeFn], ctx.emit(args[0]));
      });
    }
  }

  // Temporal extraction
  for (const t of [Types.date, Types.datetime]) {
    pyLib.register('year', [t], attribute('year'));
    pyLib.register('month', [t], attribute('month'));
    pyLib.register('day', [t], attribute('day'));
  }
  pyLib.register('hour', [Types.datetime], attribute('hour'));
  pyLib.register('minute', [Types.datetime], attribute('minute'));

  // Duration conversion
  pyLib.register('inYears', [Types.duration], (args, ctx) => py.method(ctx.emit(args[0]), 'in_years'));
  pyLib.register('inQuarters', [Types.duration], (args, ctx) => py.method(ctx.emit(args[0]), 'in_quarters'));
  pyLib.register('inMonths', [Types.duration], (args, ctx) => py.method(ctx.emit(args[0]), 'in_months'));
  pyLib.register('inWeeks', [Types.duration], (args, ctx) => py.method(ctx.emit(args[0]), 'in_weeks'));
  pyLib.register('inDays', [Types.duration], (args, ctx) => py.method(ctx.emit(args[0]), 'in_days'));
  pyLib.register('inHours', [Types.duration], (args, ctx) => py.method(ctx.emit(args[0]), 'in_hours'));
  pyLib.register('inMinutes', [Types.duration], (args, ctx) => py.method(ctx.emit(args[0]), 'in_minutes'));
  pyLib.register('inSeconds', [Types.duration], (args, ctx) => py.method(ctx.emit(args[0]), 'in_seconds'));

  // Type selectors (casting)
  pyLib.register('chr', [Types.int], helperCall('kChr'));
  pyLib.register('Int', [Types.any], helperCall('kInt'));
  pyLib.register('Float', [Types.any], helperCall('kFloat'));
  pyLib.register('String', [Types.string], identity());
  pyLib.register('String', [Types.int], fnCall('str'));
  pyLib.register('String', [Types.float], helperCall('kNumber'));
  // Not kString: that renders, and renders a string *quoted*. Reached with the
  // type unknown it has to convert, like `String:string` does. See kToString.
  pyLib.register('String', [Types.any], (args, ctx) => {
    ctx.requireHelper('kToString');
    return py.helperCall('kToString', ctx.emit(args[0]));
  });
  pyLib.register('Bool', [Types.any], (args, ctx) => {
    ctx.requireHelper('kBool');
    return py.helperCall('kBool', ctx.emit(args[0]));
  });
  pyLib.register('Data', [Types.any], (args, ctx) => {
    ctx.requireHelper('kData');
    return py.helperCall('kData', ctx.emit(args[0]));
  });
  pyLib.register('Date', [Types.date], identity());
  pyLib.register('Date', [Types.any], (args, ctx) => {
    ctx.requireHelper('kParseDate');
    return py.helperCall('kParseDate', ctx.emit(args[0]), py.str(ctx.timezone));
  });
  pyLib.register('Datetime', [Types.datetime], identity());
  pyLib.register('Datetime', [Types.any], (args, ctx) => {
    ctx.requireHelper('kParseDatetime');
    return py.helperCall('kParseDatetime', ctx.emit(args[0]), py.str(ctx.timezone));
  });
  pyLib.register('Duration', [Types.duration], identity());
  pyLib.register('Duration', [Types.any], (args, ctx) => {
    ctx.requireHelper('kParseDuration');
    return py.helperCall('kParseDuration', ctx.emit(args[0]));
  });

  // Interval - construct from object with start/end properties
  pyLib.register('Interval', [Types.interval], identity());
  pyLib.register('Interval', [Types.object], (args, ctx) => {
    ctx.requireHelper('_EloInterval');
    const obj = args[0];
    if (obj.type === 'object_literal') {
      const startProp = obj.properties.find(p => p.key === 'start');
      const endProp = obj.properties.find(p => p.key === 'end');
      if (startProp && endProp && [startProp, endProp].every(p => isDateTimeKind(p.value))) {
        ctx.requireHelper('kSpan');
        return py.helperCall('kSpan', ctx.emit(startProp.value), ctx.emit(endProp.value));
      }
    }
    return helperCall('kInterval')(args, ctx);
  });
  pyLib.register('Interval', [Types.any], helperCall('kInterval'));

  // Interval accessors
  pyLib.register('start', [Types.interval], attribute('start'));
  pyLib.register('end', [Types.interval], attribute('end'));

  // Interval arithmetic
  pyLib.register('union', [Types.interval, Types.interval], (args, ctx) => {
    ctx.requireHelper('kUnion');
    return py.helperCall('kUnion', ctx.emit(args[0]), ctx.emit(args[1]));
  });
  pyLib.register('intersection', [Types.interval, Types.interval], (args, ctx) => {
    ctx.requireHelper('kIntersection');
    return py.helperCall('kIntersection', ctx.emit(args[0]), ctx.emit(args[1]));
  });

  // Duration(Interval) - get the length of an interval
  pyLib.register('Duration', [Types.interval], (args, ctx) => {
    ctx.requireHelper('_elo_duration');
    const v = ctx.emit(args[0]);
    return py.call('EloDuration.from_timedelta', py.op(py.property(v, 'end'), '-', py.property(v, 'start')));
  });

  // Temporal equality - use kEq for datetime/duration comparisons
  pyLib.register('eq', [Types.datetime, Types.datetime], (args, ctx) => {
    ctx.requireHelper('kEq');
    return py.helperCall('kEq', ctx.emit(args[0]), ctx.emit(args[1]));
  });
  pyLib.register('neq', [Types.datetime, Types.datetime], (args, ctx) => {
    ctx.requireHelper('kEq');
    return py.not(py.helperCall('kEq', ctx.emit(args[0]), ctx.emit(args[1])));
  });
  pyLib.register('eq', [Types.duration, Types.duration], (args, ctx) => py.paren(py.op(ctx.emit(args[0]), '==', ctx.emit(args[1]))));
  pyLib.register('neq', [Types.duration, Types.duration], (args, ctx) => py.paren(py.op(ctx.emit(args[0]), '!=', ctx.emit(args[1]))));

  // Temporal comparison
  for (const t of [Types.datetime, Types.duration]) {
    pyLib.register('lt', [t, t], simpleBinaryOp('<'));
    pyLib.register('gt', [t, t], simpleBinaryOp('>'));
    pyLib.register('lte', [t, t], simpleBinaryOp('<='));
    pyLib.register('gte', [t, t], simpleBinaryOp('>='));
  }

  // Extract - pattern matching with mustache-style templates
  pyLib.register('extract', [Types.string, Types.string], (args, ctx) => {
    ctx.requireHelper('kExtract');
    const template = parseExtractTemplate((args[1] as { value: string }).value);
    return py.matchFields(template.literals, template.fields, ctx.emit(args[0]));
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
    return py.not(py.helperCall('kEq', ...args.map(a => ctx.emit(a))));
  });
  pyLib.register('lt', [Types.any, Types.any], helperCall('kLt'));
  pyLib.register('gt', [Types.any, Types.any], helperCall('kGt'));
  pyLib.register('lte', [Types.any, Types.any], helperCall('kLte'));
  pyLib.register('gte', [Types.any, Types.any], helperCall('kGte'));
  pyLib.register('and', [Types.any, Types.any], (args, ctx) => py.paren(py.op(ctx.emit(args[0]), 'and', ctx.emit(args[1]))));
  pyLib.register('or', [Types.any, Types.any], (args, ctx) => py.paren(py.op(ctx.emit(args[0]), 'or', ctx.emit(args[1]))));
  pyLib.register('not', [Types.any], (args, ctx) => {
    const emitted = ctx.emit(args[0]);
    return py.not(args[0].type === 'call' ? py.paren(emitted) : emitted);
  });

  return pyLib;
}
