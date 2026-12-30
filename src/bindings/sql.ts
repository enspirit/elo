/**
 * SQL (PostgreSQL) stdlib binding for Elo
 *
 * This module defines how Elo IR functions are emitted as PostgreSQL SQL code.
 */

import { IRExpr, IRArrayLiteral, inferType } from '../ir';
import { Types, EloType, typeEquals } from '../types';
import { StdLib, EmitContext, isDateTimeKind, nullary } from '../stdlib';
import {
  Sql, SqlOperator, PgType,
  array, arrayAggOrdered, assertFailsUnsupported, call, caseOf, caseWhen, cast, castAs, equalsAny, extract,
  fromDistinctList, fromList, fromMatch, fromNumberedList, fromRow, isNotNull, isNull, jsonObject, jsonText, ordered,
  keyword, like, listName, isDistinct, isNotDistinct, isNotTrue, not, num, op, paren, rowColumn, sign, str, subquery, subscript, substring,
  timezone, typedConstant,
} from '../compilers/sql-code';
import { parseExtractTemplate, buildExtractPattern } from '../extract';

/**
 * The PostgreSQL type an Elo type lands on, for the one thing that needs to
 * name it: an array's element type.
 */
export const PG_TYPE: Partial<Record<string, PgType>> = {
  int: 'integer',
  float: 'double precision',
  bool: 'boolean',
  string: 'text',
  date: 'date',
  datetime: 'timestamp',
  duration: 'interval',
};

/**
 * The PostgreSQL type to read a json field as, given what it holds.
 *
 * A number in `jsonb` is a `numeric`: json draws no line between 1 and 1.0, so
 * neither can the read. Reading an Int field as `integer` would also make
 * `{ a: 10 }.a / 4` truncate, which is not what Elo's `/` means.
 *
 * A String field needs no cast at all: `jsonb->>'k'` is text by definition, so
 * `::text` would say what the read already says. Knowing the field *is* a
 * String still matters — it is what sends `+` to `||` instead of to numeric
 * addition — but it is the type that carries that, not a cast.
 */
export function jsonFieldPgType(type: EloType): PgType | undefined {
  if (type.kind === 'int' || type.kind === 'float') return 'numeric';
  if (type.kind === 'string') return undefined;
  return PG_TYPE[type.kind];
}

/** `[]` written in place, which is the only list with no element to type it. */
function isEmptyList(ir: IRExpr): boolean {
  return ir.type === 'array_literal' && ir.elements.length === 0;
}

/**
 * Emit an array argument, giving an empty list the element type its context
 * needs.
 *
 * `[]` is a list of nothing in Elo and PostgreSQL has no such value: a bare
 * `ARRAY[]` is rejected with "cannot determine type of empty array", and the
 * untyped `'{}'` literal only resolves next to a typed sibling — as an
 * argument to a polymorphic function (`CARDINALITY`, `UNNEST`, `ANY`) it fails
 * the same way. So the element type comes from the list itself when it has
 * one, and otherwise from `demand`: what the operation about to consume it
 * requires. `text` where the operation does not care, since every list
 * function that *does* care says so.
 */
function arrayArg(
  ir: IRExpr,
  ctx: EmitContext<Sql>,
  demand: EloType = Types.string,
  /** The function about to order the list, when it is one that orders. */
  ordering?: 'sort' | 'min' | 'max'
): Sql {
  if (!isEmptyList(ir)) return ordering === undefined ? ctx.emit(ir) : ordered(ctx.emit(ir), ordering);
  const element = (ir as IRArrayLiteral).elementType.kind === 'any'
    ? demand
    : (ir as IRArrayLiteral).elementType;
  return cast(str('{}'), `${PG_TYPE[element.kind] ?? 'text'}[]`);
}

/**
 * Aggregating zero rows yields NULL, not an empty array, so every emitter
 * built on ARRAY_AGG answers NULL for an empty list where Elo says `[]`.
 * Falling back to the input is both the right value and the right type: when
 * the aggregate is NULL the input *was* the empty list.
 */
function aggregatedArray(ir: IRExpr, aggregate: Sql, input: Sql): Sql {
  // A list written in place with elements in it cannot aggregate to nothing,
  // so the common case keeps the shorter emission.
  if (ir.type === 'array_literal' && ir.elements.length > 0) return aggregate;
  return call('COALESCE', aggregate, input);
}

/**
 * The calls whose SQL emission is a `jsonb` value.
 *
 * SQL has two data models in play and Elo's `Object`/`Any` cannot tell them
 * apart. The input `_` is a **row**: `_.person.age` is a field reference, which
 * is what a host passing a record expects. Everything in Elo's data family is
 * **jsonb**, where a field is read with `->>` and a value only compares against
 * another jsonb. So the compiler tracks it from the expression's shape.
 */
const JSONB_CALLS: ReadonlySet<string> = new Set([
  'fetch', 'patch', 'merge', 'deepMerge',
]);

/** Whether an emitted expression is a `jsonb` value. */
export function isJsonb(ir: IRExpr): boolean {
  switch (ir.type) {
    case 'object_literal':
      return true;
    case 'call':
      if (JSONB_CALLS.has(ir.fn)) return true;
      // `Data` passes a list and an object literal straight through and wraps
      // everything else in elo_data, so only the list case is not jsonb.
      if (ir.fn === 'Data') return ir.argTypes[0]?.kind !== 'array';
      return false;
    case 'let':
    case 'typedef':
    case 'guard':
      return isJsonb(ir.body);
    case 'if':
      return isJsonb(ir.then);
    default:
      return false;
  }
}

/**
 * A member read resolved against the json document it reads from: the
 * expression holding the document, and the keys down to the value.
 *
 * `null` when the object is not a document, which is how `_.person.age` keeps
 * compiling to a row field reference. A chain is resolved in one go because
 * `jsonb->>'user'` is *text*, and reading `.name` off that is not a json
 * operation at all — the whole path has to go through `#>>` instead.
 */
export function jsonPath(ir: IRExpr): { root: IRExpr; path: string[] } | null {
  if (ir.type !== 'member_access') return null;
  const inner = jsonPath(ir.object);
  if (inner) return { root: inner.root, path: [...inner.path, ir.property] };
  if (isJsonb(ir.object) || inferType(ir.object).kind === 'object') {
    return { root: ir.object, path: [ir.property] };
  }
  return null;
}

/**
 * `to_jsonb(x)`, with the cast PostgreSQL needs to resolve it.
 *
 * `to_jsonb` is polymorphic and a bare literal is `unknown`, so
 * `to_jsonb('Alice')` does not resolve at all. The Elo type names the overload
 * it wants. An array constructor already carries its type, and a value that is
 * jsonb already needs nothing.
 */
export function toJsonb(ir: IRExpr, ctx: EmitContext<Sql>): Sql {
  if (isJsonb(ir)) return ctx.emit(ir);
  const pg = PG_TYPE[inferType(ir).kind];
  const emitted = ctx.emit(ir);
  return pg ? call('to_jsonb', cast(emitted, pg)) : call('to_jsonb', emitted);
}

/**
 * Whether an expression is a field read off `jsonb`.
 *
 * Elo's `Object` is `jsonb` on PostgreSQL, and `jsonb->>'k'` is **text**
 * whatever the stored value is. So `{ budget: 1500 }.budget` emits the text
 * `'1500'`, and `… = 1500` has no operator at all — "operator does not exist:
 * text = integer". The read cannot say what type it produced, so the type has
 * to come from whatever the value is being used with.
 *
 * `let` and `if` are transparent: their value is their body's, and the fixture
 * `(let obj = { x: 10 } in obj.x) == 10` is exactly that case.
 */
export function readsJsonField(ir: IRExpr): boolean {
  switch (ir.type) {
    case 'member_access':
      // A read whose type the checker supplied is already cast, so it needs
      // nothing from its context.
      return jsonPath(ir) !== null && ir.inferredType.kind === 'any';
    case 'let':
    case 'typedef':
    case 'guard':
      return readsJsonField(ir.body);
    case 'if':
      return readsJsonField(ir.then);
    default:
      return false;
  }
}

/**
 * The PostgreSQL type to bring a json field read to, so it can sit next to
 * `ir`.
 *
 * Numbers go to `numeric` rather than through text: `{ a: 1.0 }.a == 1` is
 * true in Elo, where `'1.0' = '1'` is not, and `'10' < '9'` is not an
 * ordering. `null` means the text the read already is: either the other side
 * is a string, or it is another field read and the two are comparable as they
 * stand.
 */
/**
 * What an operator itself says about its operands, for when both of them are
 * untyped field reads and neither can tell the other anything.
 *
 * Only the operators whose reading is unambiguous are here. `=` and `<>`
 * compare two reads as text, which is right for every value whose json form is
 * canonical, and `||` is text by definition — so they are absent rather than
 * guessed at.
 */
const OPERATOR_DEMAND: Partial<Record<string, PgType>> = {
  '+': 'numeric', '-': 'numeric', '*': 'numeric', '/': 'numeric', '%': 'numeric',
  '<': 'numeric', '>': 'numeric', '<=': 'numeric', '>=': 'numeric',
  'AND': 'boolean', 'OR': 'boolean',
};

function demandedPgType(sibling: IRExpr, operator: string): PgType | null {
  if (readsJsonField(sibling)) return OPERATOR_DEMAND[operator] ?? null;
  switch (inferType(sibling).kind) {
    case 'int':
    case 'float':
      return 'numeric';
    case 'bool':
      return 'boolean';
    case 'date':
      return 'date';
    case 'datetime':
      return 'timestamp';
    case 'duration':
      return 'interval';
    default:
      return null;
  }
}

/**
 * The PostgreSQL type an emitted expression has, where the compiler knows it.
 *
 * For the one place SQL needs several expressions to agree on a type and Elo
 * does not: COALESCE, which is how `a | b` compiles. `null` means "let
 * PostgreSQL decide" — a parameter or a subquery it will unify on its own —
 * and only two *known* and different types are a conflict worth casting away.
 */
export function pgTypeOf(ir: IRExpr): PgType | null {
  if (readsJsonField(ir)) return 'text';
  switch (ir.type) {
    case 'let':
    case 'typedef':
    case 'guard':
      return pgTypeOf(ir.body);
    case 'if':
      return pgTypeOf(ir.then);
    case 'member_access':
      // What the read *has*, which is not the same question as what cast it
      // needs: a String field needs none — `->>` is already text — but its
      // type is `text` all the same, and COALESCE has to be told so. Reading
      // the cast instead answered "no type" and let `o.x | 0` through as
      // COALESCE(text, integer).
      if (jsonPath(ir) !== null) {
        return jsonFieldPgType(ir.inferredType) ?? 'text';
      }
      return PG_TYPE[inferType(ir).kind] ?? null;
    default:
      return PG_TYPE[inferType(ir).kind] ?? null;
  }
}

/**
 * `=` and `<>`, with the one case PostgreSQL cannot express directly:
 * comparing against `[]`.
 *
 * An empty list has no element type to cast to, and the other operand's is not
 * always knowable — but the comparison does not need it. `xs == []` means "xs
 * is an empty list", which CARDINALITY answers whatever the elements are. The
 * null check is there because `null == []` is false in Elo, while
 * `CARDINALITY(NULL)` is null rather than a count.
 */
function sqlComparison(operator: '=' | '<>'): (args: IRExpr[], ctx: EmitContext<Sql>) => Sql {
  return (args, ctx) => {
    const emptyLeft = isEmptyList(args[0]);
    const emptyRight = isEmptyList(args[1]);
    if (emptyLeft && emptyRight) return keyword(operator === '=' ? 'TRUE' : 'FALSE');
    if (emptyLeft || emptyRight) {
      const other = ctx.emit(emptyLeft ? args[1] : args[0]);
      const isEmpty = paren(op(isNotNull(other), 'AND', op(call('CARDINALITY', other), '=', num(0))));
      return operator === '=' ? isEmpty : paren(not(isEmpty));
    }
    // `= NULL` is null in SQL whatever the other operand is, and `<> 'x'` is null
    // for a null: in Elo null is a value, equal to itself and to nothing else.
    const nullAt = args.findIndex(arg => arg.type === 'null_literal');
    if (nullAt >= 0) {
      const other = ctx.emit(args[1 - nullAt]);
      return operator === '=' ? isNull(other) : isNotNull(other);
    }
    const [left, right] = args.map(neverNull);
    // An `=` against a value that is never null stays an `=`, which an index
    // serves. It is null where Elo says false, and a condition reads both alike.
    if (operator === '=' ? left || right : left && right) return sqlBinaryOp(operator)(args, ctx);
    const operands = [operandOf(args[0], args[1], operator, 'left', ctx), operandOf(args[1], args[0], operator, 'right', ctx)] as const;
    return operator === '=' ? isNotDistinct(...operands) : isDistinct(...operands);
  };
}

const LITERALS: ReadonlySet<IRExpr['type']> = new Set([
  'int_literal', 'float_literal', 'bool_literal', 'string_literal', 'date_literal', 'datetime_literal',
  'duration_literal', 'object_literal', 'array_literal',
]);
/** The functions that answer null only for a null. */
const STRICT: ReadonlySet<string> = new Set([
  'add', 'sub', 'mul', 'neg', 'lt', 'gt', 'lte', 'gte', 'and', 'or', 'not', 'eq', 'neq',
  'length', 'upper', 'lower', 'trim', 'concat',
]);

/**
 * Whether PostgreSQL cannot answer null for an expression, read off how it is
 * written and never off its type, which proves nothing about the value.
 */
function neverNull(ir: IRExpr): boolean {
  let known = NEVER_NULL.get(ir);
  if (known === undefined) {
    known = LITERALS.has(ir.type)
      || (ir.type === 'call' && (ir.fn === 'isNull' || ir.fn === 'isNotNull' || (STRICT.has(ir.fn) && ir.args.every(neverNull))));
    NEVER_NULL.set(ir, known);
  }
  return known;
}
const NEVER_NULL = new WeakMap<IRExpr, boolean>();

/**
 * Helper for SQL binary operators
 */
function sqlBinaryOp(operator: SqlOperator): (args: IRExpr[], ctx: EmitContext<Sql>) => Sql {
  return (args, ctx) => {
    const left = operandOf(args[0], args[1], operator, 'left', ctx);
    const right = operandOf(args[1], args[0], operator, 'right', ctx);
    return op(left, operator, right);
  };
}

/**
 * One operand of a binary operator, with a json field read cast to the type
 * the other operand has. Applies to arithmetic and ordering as much as to
 * equality: `{ a: 1 }.a + 1` and `{ a: 1 }.a > 0` were just as broken.
 */
function operandOf(
  ir: IRExpr,
  sibling: IRExpr,
  operator: string,
  side: 'left' | 'right',
  ctx: EmitContext<Sql>
): Sql {
  // A jsonb value only compares against another jsonb: `fetch(d, .name) =
  // 'Alice'` makes PostgreSQL read 'Alice' *as json*, where a bare word is not
  // valid json, so the error is about the literal rather than the types.
  if (isJsonb(sibling) && !isJsonb(ir)) return toJsonb(ir, ctx);

  const emitted = ctx.emit(ir);
  if (!readsJsonField(ir)) return emitted;
  const demand = demandedPgType(sibling, operator);
  return demand ? cast(paren(emitted), demand) : emitted;
}

/**
 * The calls of `fail` to write as a condition, by their operands: what a
 * binding is handed of the call.
 */
const RAISED = new WeakSet<IRExpr[]>();

/**
 * `fail(...)` where it stands for a whole branch, as a Bool that is never
 * answered: PostgreSQL gives a CASE one type, and `fail` has none. Through a
 * `let`, whose names the message may use, and a choice that fails on both
 * sides. Null when the branch can answer.
 */
export function asRaised(ir: IRExpr): IRExpr | null {
  // One per node: a node made anew each time it is asked for is a node the
  // walk has never seen, which it would then walk each time.
  let raised = AS_RAISED.get(ir);
  if (raised === undefined) AS_RAISED.set(ir, (raised = raisedForm(ir)));
  return raised;
}

const AS_RAISED = new WeakMap<IRExpr, IRExpr | null>();

function raisedForm(ir: IRExpr): IRExpr | null {
  if (ir.type === 'call' && ir.fn === 'fail' && ir.args.length === 1) {
    const args = [...ir.args];
    RAISED.add(args);
    return { ...ir, args };
  }
  if (ir.type === 'let') {
    const body = asRaised(ir.body);
    return body && { ...ir, body };
  }
  if (ir.type === 'if') {
    const then = asRaised(ir.then);
    const otherwise = then && asRaised(ir.else);
    return then && otherwise && { ...ir, then, else: otherwise };
  }
  return null;
}

/**
 * Create the SQL standard library binding
 */
export function createSQLBinding(): StdLib<Sql> {
  const sqlLib = new StdLib<Sql>();
  // `(data)::jsonb #> (path)::text[]`: the value at a path, as json.
  const fetchPath = (data: Sql, path: Sql): Sql =>
    op(cast(paren(data), 'jsonb'), '#>', cast(paren(path), 'text[]'));

  // The clock is read in the timezone of the program, which is the session's
  // only when the program is given none.
  sqlLib.register('today', [], (_args, ctx) => call('elo_today', timezone(ctx.timezone)));
  sqlLib.register('now', [], (_args, ctx) => call('elo_now', timezone(ctx.timezone)));
  sqlLib.register('bot', [], nullary(typedConstant('TIMESTAMP', '0001-01-01 00:00:00')));
  sqlLib.register('eot', [], nullary(typedConstant('TIMESTAMP', '9999-12-31 23:59:59')));

  // Period boundary functions using date_trunc
  const periodBoundarySQL: Record<string, { truncate: string; end?: string }> = {
    'start_of_day': { truncate: 'day' },
    'end_of_day': { truncate: 'day', end: '1 day' },
    'start_of_week': { truncate: 'week' },
    'end_of_week': { truncate: 'week', end: '7 days' },
    'start_of_month': { truncate: 'month' },
    'end_of_month': { truncate: 'month', end: '1 month' },
    'start_of_quarter': { truncate: 'quarter' },
    'end_of_quarter': { truncate: 'quarter', end: '3 months' },
    'start_of_year': { truncate: 'year' },
    'end_of_year': { truncate: 'year', end: '1 year' },
  };

  const camelCaseSQLMap: Record<string, { truncate: string; end?: string }> = {
    'startOfDay': { truncate: 'day' },
    'endOfDay': { truncate: 'day', end: '1 day' },
    'startOfWeek': { truncate: 'week' },
    'endOfWeek': { truncate: 'week', end: '7 days' },
    'startOfMonth': { truncate: 'month' },
    'endOfMonth': { truncate: 'month', end: '1 month' },
    'startOfQuarter': { truncate: 'quarter' },
    'endOfQuarter': { truncate: 'quarter', end: '3 months' },
    'startOfYear': { truncate: 'year' },
    'endOfYear': { truncate: 'year', end: '1 year' },
  };

  // The end of a period is its start, plus the period, less a second. PostgreSQL
  // reads a date there as a timestamptz, at midnight of the session's timezone.
  const periodBoundary = (truncate: string, base: Sql, end?: string): Sql => {
    const truncated = call('date_trunc', str(truncate), castAs(base, 'timestamp'));
    if (!end) return truncated;
    return op(op(truncated, '+', typedConstant('INTERVAL', end)), '-', typedConstant('INTERVAL', '1 second'));
  };
  for (const [fn, { truncate, end }] of Object.entries(periodBoundarySQL)) {
    sqlLib.register(fn, [Types.datetime], (args, ctx) => {
      return periodBoundary(truncate, ctx.emit(args[0]), end);
    });
  }
  for (const [fn, { truncate, end }] of Object.entries(camelCaseSQLMap)) {
    for (const t of [Types.date, Types.datetime]) {
      sqlLib.register(fn, [t], (args, ctx) => {
        return periodBoundary(truncate, ctx.emit(args[0]), end);
      });
    }
  }

  // String concatenation uses || in SQL
  sqlLib.register('add', [Types.string, Types.string], (args, ctx) =>
    call('elo_cat', ctx.emit(args[0]), ctx.emit(args[1])));

  // String multiplication (repeat). elo_repeat bounds the result length by
  // the limit maxStringLength, as kRepeat does on the other targets; bare REPEAT
  // would let a short expression allocate an arbitrarily large string.
  sqlLib.register('mul', [Types.string, Types.int], (args, ctx) =>
    call('elo_repeat', ctx.emit(args[0]), ctx.emit(args[1])));
  sqlLib.register('mul', [Types.int, Types.string], (args, ctx) =>
    call('elo_repeat', ctx.emit(args[1]), ctx.emit(args[0])));

  // List concatenation uses || in PostgreSQL (array concatenation). Appending
  // `[]` is the identity, which spares PostgreSQL an element type an empty
  // list cannot give it; with both sides empty there is nothing to borrow
  // from, so the default cast applies.
  sqlLib.register('add', [Types.array, Types.array], (args, ctx) => {
    const emptyLeft = isEmptyList(args[0]);
    const emptyRight = isEmptyList(args[1]);
    if (emptyLeft && emptyRight) return arrayArg(args[0], ctx);
    if (emptyLeft) return ctx.emit(args[1]);
    if (emptyRight) return ctx.emit(args[0]);
    return call('elo_cat_list', ctx.emit(args[0]), ctx.emit(args[1]));
  });

  // PostgreSQL types an integer literal that fits in 32 bits as `integer`,
  // and integer arithmetic raises "integer out of range" past 2^31 - 1, where
  // the other three targets keep going: Ruby and Python have arbitrary
  // precision, JavaScript is exact up to 2^53. Widening the left operand to
  // `bigint` (with CAST, which needs no parentheses whatever the operand is) makes the whole operation 64-bit, which covers every integer the
  // JavaScript target can represent exactly. Statically-integer case only,
  // for the same reason as `div` below.
  const WIDENED = new Set(['add', 'sub', 'mul']);
  for (const [name, operator] of [['add', '+'], ['sub', '-'], ['mul', '*']] as const) {
    sqlLib.register(name, [Types.int, Types.int], (args, ctx) => {
      const right = ctx.emit(args[1]);
      // An integer `+ - *` on the left is bigint already: no second cast.
      const l = args[0];
      if (l.type === 'call' && WIDENED.has(l.fn) && l.argTypes.every(t => t.kind === 'int')) {
        return op(ctx.emit(l), operator, right);
      }
      return op(castAs(ctx.emit(l), 'bigint'), operator, right);
    });
  }
  // SQL uses native operators for all types - type generalization handles all combinations
  sqlLib.register('add', [Types.any, Types.any], sqlBinaryOp('+'));
  sqlLib.register('sub', [Types.any, Types.any], sqlBinaryOp('-'));
  sqlLib.register('mul', [Types.any, Types.any], sqlBinaryOp('*'));
  // PostgreSQL truncates integer / integer, where Elo's `/` is real division
  // in every target — `7 / 2` is 3.5, not 3. Casting the left operand is
  // enough to make the division real, and `double precision` is what the
  // other three produce: Ruby's fdiv, JavaScript's `/` and Python's `/` are
  // all IEEE doubles. Ruby's binding makes the same opt-out, for the same
  // reason, right above its own numeric registrations.
  //
  // Only the statically-integer case. As soon as either operand is a Float
  // PostgreSQL divides as reals already, and when neither type is known there
  // is nothing to cast to: a cast that fixed Int / Int would break
  // Duration / Int, which goes through the same `Any` signature.
  sqlLib.register('div', [Types.int, Types.int], (args, ctx) => {
    const left = ctx.emit(args[0]);
    const right = ctx.emit(args[1]);
    return op(cast(left, 'double precision'), '/', right);
  });
  sqlLib.register('div', [Types.any, Types.any], sqlBinaryOp('/'));
  // Elo's `%` is floored: the result takes the sign of the divisor, as it does
  // in Ruby and Python. PostgreSQL's `%` is truncated like C's, so `-7 % 3` is
  // -1 there where Elo says 2, and it has no floored modulo to call. A pure
  // expression has nowhere to define a helper either, so the correction is
  // inline — which does evaluate the divisor twice.
  //
  // With a Float operand there is no `%` to correct: PostgreSQL has none for
  // double precision. elo_mod (prelude) computes Python's floored remainder
  // exactly. An operand of unknown type keeps the inline form below, which is
  // right for integers; a Float reaches elo_mod when its type is known.
  for (const [leftType, rightType] of [
    [Types.float, Types.float], [Types.float, Types.int], [Types.int, Types.float],
  ]) {
    sqlLib.register('mod', [leftType, rightType], (args, ctx) =>
      call('elo_mod', ctx.emit(args[0]), ctx.emit(args[1])));
  }
  sqlLib.register('mod', [Types.any, Types.any], (args, ctx) => {
    const left = ctx.emit(args[0]);
    const right = ctx.emit(args[1]);
    return op(paren(op(paren(op(left, '%', right)), '+', right)), '%', right);
  });
  // A decimal literal such as `0.5` is `numeric` in PostgreSQL, and
  // POWER(numeric, numeric) rounds to numeric precision: POWER(2, 0.5) is
  // 1.4142135623730950 there, where the other targets give the IEEE double
  // 1.4142135623730951. Casting the base makes PostgreSQL pick
  // POWER(double precision, double precision), the same operation as theirs.
  sqlLib.register('pow', [Types.any, Types.any], (args, ctx) =>
    call('POWER', castAs(ctx.emit(args[0]), 'double precision'), ctx.emit(args[1])));

  // Temporal arithmetic
  // Special case: today() + duration('P1D') -> TODAY + INTERVAL '1 day' (for TOMORROW)
  sqlLib.register('add', [Types.date, Types.duration], (args, ctx) => {
    const leftArg = args[0];
    const rightArg = args[1];
    if (leftArg.type === 'call' && leftArg.fn === 'today' &&
        rightArg.type === 'duration_literal' && rightArg.value === 'P1D') {
      return op(ctx.emit(leftArg), '+', typedConstant('INTERVAL', '1 day'));
    }
    const left = ctx.emit(args[0]);
    const right = ctx.emit(args[1]);
    return op(left, '+', right);
  });

  // Other temporal additions are covered by any,any registration

  // Special case: today() - duration('P1D') -> TODAY - INTERVAL '1 day' (for YESTERDAY)
  sqlLib.register('sub', [Types.date, Types.duration], (args, ctx) => {
    const leftArg = args[0];
    const rightArg = args[1];
    if (leftArg.type === 'call' && leftArg.fn === 'today' &&
        rightArg.type === 'duration_literal' && rightArg.value === 'P1D') {
      return op(ctx.emit(leftArg), '-', typedConstant('INTERVAL', '1 day'));
    }
    const left = ctx.emit(args[0]);
    const right = ctx.emit(args[1]);
    return op(left, '-', right);
  });

  // Date - Date is an INTERVAL between two timestamps: PostgreSQL answers a
  // number of days for two dates, and a date moved by hours is a timestamp.
  sqlLib.register('sub', [Types.date, Types.date], (args, ctx) => {
    return op(castAs(ctx.emit(args[0]), 'timestamp'), '-', castAs(ctx.emit(args[1]), 'timestamp'));
  });
  sqlLib.register('sub', [Types.datetime, Types.datetime], (args, ctx) => {
    const left = ctx.emit(args[0]);
    const right = ctx.emit(args[1]);
    return op(left, '-', right);  // TIMESTAMP - TIMESTAMP already returns INTERVAL in PostgreSQL
  });

  // Other temporal subtractions and duration scaling are covered by any,any registrations

  // Comparison operators - SQL handles all types, type generalization applies
  sqlLib.register('lt', [Types.any, Types.any], sqlBinaryOp('<'));
  sqlLib.register('gt', [Types.any, Types.any], sqlBinaryOp('>'));
  sqlLib.register('lte', [Types.any, Types.any], sqlBinaryOp('<='));
  sqlLib.register('gte', [Types.any, Types.any], sqlBinaryOp('>='));
  sqlLib.register('eq', [Types.any, Types.any], sqlComparison('='));
  sqlLib.register('neq', [Types.any, Types.any], sqlComparison('<>'));

  // Logical operators
  sqlLib.register('and', [Types.any, Types.any], sqlBinaryOp('AND'));
  sqlLib.register('or', [Types.any, Types.any], sqlBinaryOp('OR'));

  // Unary operators - type generalization handles int, float, and any
  sqlLib.register('neg', [Types.any], (args, ctx) => {
    const operand = ctx.emit(args[0]);
    return sign('-', operand);
  });
  sqlLib.register('pos', [Types.any], (args, ctx) => {
    const operand = ctx.emit(args[0]);
    return sign('+', operand);
  });
  sqlLib.register('not', [Types.any], (args, ctx) => {
    const operand = ctx.emit(args[0]);
    // NOT of a null is null, where `!` of one is true.
    return neverNull(args[0]) ? not(operand) : isNotTrue(operand);
  });

  // Assert function - type generalization handles bool and any. A failed
  // assertion is an error of the statement, raised by the prelude. It ended
  // the session (pg_terminate_backend), so that a formula could drop the
  // connections of a pool one by one.
  sqlLib.register('assert', [Types.any], (args, ctx) => {
    const condition = ctx.emit(args[0]);
    return caseWhen([[condition, keyword('TRUE')]], call('elo_assertion_failed', str('Assertion failed')));
  });
  sqlLib.register('assert', [Types.any, Types.string], (args, ctx) => {
    const condition = ctx.emit(args[0]);
    return caseWhen([[condition, keyword('TRUE')]], call('elo_assertion_failed', ctx.emit(args[1])));
  });

  // AssertFails - expects a function to throw when called
  // In PostgreSQL, we use a DO block with exception handling
  sqlLib.register('assertFails', [Types.fn], (args, ctx) => {
    // For SQL, assertFails tests are skipped since PostgreSQL exception handling
    // requires procedural context that's not available in pure SQL expressions
    return assertFailsUnsupported();
  });

  // Array functions
  sqlLib.register('length', [Types.array], (args, ctx) =>
    call('COALESCE', call('CARDINALITY', arrayArg(args[0], ctx)), num(0)));
  sqlLib.register('count', [Types.array], (args, ctx) =>
    call('COALESCE', call('CARDINALITY', arrayArg(args[0], ctx)), num(0)));
  // PostgreSQL only subscripts a parenthesised expression: `ARRAY[1, 2][1]` is
  // a syntax error where `(ARRAY[1, 2])[1]` is 1. A column reference parses
  // either way, which is why every list literal indexed in place used to emit
  // SQL that psql rejected. Always parenthesising is both correct and the
  // shortest rule to keep.
  const element = (receiver: Sql, index: Sql) => subscript(paren(receiver), index);
  sqlLib.register('at', [Types.array, Types.int], (args, ctx) =>
    element(arrayArg(args[0], ctx), op(ctx.emit(args[1]), '+', num(1))));
  sqlLib.register('first', [Types.array], (args, ctx) =>
    element(arrayArg(args[0], ctx), num(1)));
  sqlLib.register('last', [Types.array], (args, ctx) =>
    element(arrayArg(args[0], ctx), call('CARDINALITY', arrayArg(args[0], ctx))));
  sqlLib.register('min', [Types.array], (args, ctx) =>
    subquery(call('MIN', listName('v')), fromList(arrayArg(args[0], ctx, undefined, 'min'), 'v')));
  sqlLib.register('max', [Types.array], (args, ctx) =>
    subquery(call('MAX', listName('v')), fromList(arrayArg(args[0], ctx, undefined, 'max'), 'v')));
  sqlLib.register('min', [Types.any, Types.any], (args, ctx) => call('LEAST', ...args.map(a => ctx.emit(a))));
  sqlLib.register('max', [Types.any, Types.any], (args, ctx) => call('GREATEST', ...args.map(a => ctx.emit(a))));
  sqlLib.register('sum', [Types.array], (args, ctx) =>
    call('COALESCE', subquery(call('SUM', listName('v')), fromList(arrayArg(args[0], ctx, Types.float), 'v')), num(0)));
  sqlLib.register('avg', [Types.array], (args, ctx) =>
    subquery(call('AVG', listName('v')), fromList(arrayArg(args[0], ctx, Types.float), 'v')));
  sqlLib.register('sum', [Types.array, Types.any], (args, ctx) => {
    const initType = inferType(args[1]);
    const init = ctx.emit(args[1]);
    const arr = arrayArg(args[0], ctx, initType);
    // The init is written once, in a subquery: the fold and the COALESCE both read it as _r.i.
    // COALESCE outside the fold, not inside it. Folding against a literal zero
    // meant the init had to be numeric for the two to match —
    // `sum([P1D, P2D], P0D)` could not put an interval next to an integer.
    // Aggregating zero rows is null, which makes the whole fold null, which
    // COALESCE answers with the init: the identity of the fold, already the
    // right type by construction.
    const fold = typeEquals(initType, Types.string)
      ? op(rowColumn('i'), '||', subquery(call('STRING_AGG', listName('v'), str('')), fromList(arr, 'v')))
      : op(rowColumn('i'), '+', subquery(call('SUM', listName('v')), fromList(arr, 'v')));
    return subquery(call('COALESCE', fold, rowColumn('i')), fromRow([['i', init]]));
  });
  sqlLib.register('isEmpty', [Types.array], (args, ctx) =>
    paren(op(call('COALESCE', call('CARDINALITY', arrayArg(args[0], ctx)), num(0)), '=', num(0))));
  // `= ANY` compares the needle against the elements, so an empty list has to
  // take its element type from the needle or the comparison has no operator.
  sqlLib.register('contains', [Types.array, Types.any], (args, ctx) =>
    paren(equalsAny(ctx.emit(args[1]), arrayArg(args[0], ctx, inferType(args[1])))));
  sqlLib.register('sort', [Types.array], (args, ctx) => {
    const arr = arrayArg(args[0], ctx, undefined, 'sort');
    return aggregatedArray(args[0], subquery(arrayAggOrdered('v', 'v'), fromList(arr, 'v')), arr);
  });

  // String functions
  sqlLib.register('length', [Types.string], (args, ctx) => call('LENGTH', ctx.emit(args[0])));
  sqlLib.register('upper', [Types.string], (args, ctx) => call('UPPER', ctx.emit(args[0])));
  sqlLib.register('lower', [Types.string], (args, ctx) => call('LOWER', ctx.emit(args[0])));
  sqlLib.register('trim', [Types.string], (args, ctx) => call('TRIM', ctx.emit(args[0])));
  sqlLib.register('trimStart', [Types.string], (args, ctx) => call('LTRIM', ctx.emit(args[0])));
  sqlLib.register('trimEnd', [Types.string], (args, ctx) => call('RTRIM', ctx.emit(args[0])));
  sqlLib.register('reverse', [Types.string], (args, ctx) => call('REVERSE', ctx.emit(args[0])));
  sqlLib.register('startsWith', [Types.string, Types.string], (args, ctx) =>
    call('starts_with', ctx.emit(args[0]), ctx.emit(args[1])));
  // Not LIKE: the suffix is data, and `%` and `_` in it would be wildcards.
  // Each operand is written once.
  sqlLib.register('endsWith', [Types.string, Types.string], (args, ctx) =>
    call('starts_with', call('REVERSE', ctx.emit(args[0])), call('REVERSE', ctx.emit(args[1]))));
  sqlLib.register('contains', [Types.string, Types.string], (args, ctx) =>
    paren(op(call('elo_position', ctx.emit(args[0]), ctx.emit(args[1])), '>', num(0))));
  // PostgreSQL SUBSTRING is 1-based, Elo is 0-based
  sqlLib.register('substring', [Types.string, Types.int, Types.int], (args, ctx) =>
    call('elo_substring', ctx.emit(args[0]), ctx.emit(args[1]), ctx.emit(args[2])));
  // slice(s, start, end): end is exclusive, so the length is end - start
  // Each operand is written once, in a subquery, and the rest refer to it by
  // column: writing an operand twice doubled the text at each nesting level.
  sqlLib.register('slice', [Types.string, Types.int, Types.int], (args, ctx) =>
    call('elo_slice', ctx.emit(args[0]), ctx.emit(args[1]), ctx.emit(args[2])));
  sqlLib.register('concat', [Types.string, Types.string], (args, ctx) =>
    call('elo_concat', ctx.emit(args[0]), ctx.emit(args[1])));
  // indexOf returns NULL when not found, 0-based index otherwise
  // elo_position answers from 1 (or 0 if not found), NULLIF converts 0 to NULL
  sqlLib.register('indexOf', [Types.string, Types.string], (args, ctx) =>
    paren(op(call('NULLIF', call('elo_position', ctx.emit(args[0]), ctx.emit(args[1])), num(0)), '-', num(1))));
  // Literal replacement, not regex: the search string is matched verbatim
  // (matching JS/Ruby/Python). replace() replaces the first occurrence and
  // replaceAll() all of them. Both searches, and the size of what replaceAll
  // answers, are bounded in the prelude: see MAX_SEARCH_COST.
  sqlLib.register('replace', [Types.string, Types.string, Types.string], (args, ctx) =>
    call('elo_replace', ctx.emit(args[0]), ctx.emit(args[1]), ctx.emit(args[2])));
  sqlLib.register('replaceAll', [Types.string, Types.string, Types.string], (args, ctx) =>
    call('elo_replace_all', ctx.emit(args[0]), ctx.emit(args[1]), ctx.emit(args[2])));
  sqlLib.register('isEmpty', [Types.string], (args, ctx) =>
    paren(op(call('LENGTH', ctx.emit(args[0])), '=', num(0))));
  sqlLib.register('isBlank', [Types.string], (args, ctx) =>
    paren(op(call('LENGTH', call('TRIM', ctx.emit(args[0]))), '=', num(0))));
  // elo_lpad/elo_rpad bound the target length by the limit maxStringLength, as
  // kPad does on the other targets.
  sqlLib.register('padStart', [Types.string, Types.int, Types.string], (args, ctx) =>
    call('elo_lpad', ctx.emit(args[0]), ctx.emit(args[1]), ctx.emit(args[2])));
  sqlLib.register('padEnd', [Types.string, Types.int, Types.string], (args, ctx) =>
    call('elo_rpad', ctx.emit(args[0]), ctx.emit(args[1]), ctx.emit(args[2])));

  // Numeric functions
  sqlLib.register('abs', [Types.int], (args, ctx) => call('ABS', ctx.emit(args[0])));
  sqlLib.register('abs', [Types.float], (args, ctx) => call('ABS', ctx.emit(args[0])));
  sqlLib.register('round', [Types.int], (args, ctx) => ctx.emit(args[0]));
  // ROUND(double precision) is banker's rounding in PostgreSQL, while
  // ROUND(numeric) rounds away from zero like the other targets. POWER() and
  // friends yield double precision, so the cast is not optional.
  sqlLib.register('round', [Types.float], (args, ctx) => call('ROUND', cast(paren(ctx.emit(args[0])), 'numeric')));
  sqlLib.register('round', [Types.any], (args, ctx) => call('ROUND', cast(paren(ctx.emit(args[0])), 'numeric')));
  // Same definition as the other targets: round(x * 10^n) / 10^n.
  for (const t of [Types.int, Types.float]) {
    sqlLib.register('round', [t, Types.int], (args, ctx) => {
      return call('elo_round', ctx.emit(args[0]), ctx.emit(args[1]));
    });
  }
  sqlLib.register('floor', [Types.int], (args, ctx) => ctx.emit(args[0]));
  sqlLib.register('floor', [Types.float], (args, ctx) => call('FLOOR', ctx.emit(args[0])));
  // Without an explicit Any, the arity fallback took the Int identity and
  // `floor(x)` on an unknown type compiled to `x`. FLOOR() is correct for an
  // integer too, so the all-types emission is the Float one.
  sqlLib.register('floor', [Types.any], (args, ctx) => call('FLOOR', ctx.emit(args[0])));
  sqlLib.register('ceil', [Types.int], (args, ctx) => ctx.emit(args[0]));
  sqlLib.register('ceil', [Types.float], (args, ctx) => call('CEIL', ctx.emit(args[0])));
  sqlLib.register('ceil', [Types.any], (args, ctx) => call('CEIL', ctx.emit(args[0])));
  // SQRT(numeric) rounds to numeric precision; the double one is correctly
  // rounded, like the other targets, and raises on a negative number. An
  // operand of unknown type reaches the same form through the arity fallback.
  for (const t of [Types.int, Types.float]) {
    sqlLib.register('sqrt', [t], (args, ctx) => call('SQRT', castAs(ctx.emit(args[0]), 'double precision')));
  }

  // 32-bit operations, inline on bigint: `& 4294967295` is the floored
  // remainder modulo 2^32 for any bigint, negative ones included (two's
  // complement), which is what the other targets compute. The product of two
  // such values reaches 2^64 and overflows bigint, so mul32 multiplies in
  // numeric. Shifts are at most 31 places on a value below 2^32, below 2^63.
  // Only Int is registered: an operand of unknown type reaches the same
  // integer form through the arity fallback, as for `%`, and an explicit Any
  // signature would be one no fixture can reach (SQL has no lambdas).
  const u32 = (e: Sql) => paren(op(castAs(e, 'bigint'), '&', num(4294967295)));
  const shift = (e: Sql) => castAs(op(castAs(e, 'bigint'), '&', num(31)), 'integer');
  const int2 = [Types.int, Types.int];
  sqlLib.register('u32', [Types.int], (args, ctx) => u32(ctx.emit(args[0])));
  sqlLib.register('xor32', int2, (args, ctx) => paren(op(u32(ctx.emit(args[0])), '#', u32(ctx.emit(args[1])))));
  sqlLib.register('and32', int2, (args, ctx) => paren(op(u32(ctx.emit(args[0])), '&', u32(ctx.emit(args[1])))));
  sqlLib.register('or32', int2, (args, ctx) => paren(op(u32(ctx.emit(args[0])), '|', u32(ctx.emit(args[1])))));
  sqlLib.register('shl32', int2, (args, ctx) =>
    paren(op(paren(op(u32(ctx.emit(args[0])), '<<', shift(ctx.emit(args[1])))), '&', num(4294967295))));
  sqlLib.register('shr32', int2, (args, ctx) =>
    paren(op(u32(ctx.emit(args[0])), '>>', shift(ctx.emit(args[1])))));
  sqlLib.register('mul32', int2, (args, ctx) =>
    castAs(op(paren(op(castAs(u32(ctx.emit(args[0])), 'numeric'), '*', u32(ctx.emit(args[1])))), '%', num(4294967296)), 'bigint'));

  // Duration unit conversion functions
  // Approximate units use standard conversions: 1y=365.25d, 1m=30.4375d, 1q=91.3125d
  sqlLib.register('inYears', [Types.duration], (args, ctx) =>
    paren(op(extract('EPOCH', ctx.emit(args[0])), '/', num('31557600.0'))));
  sqlLib.register('inQuarters', [Types.duration], (args, ctx) =>
    paren(op(extract('EPOCH', ctx.emit(args[0])), '/', num('7889400.0'))));
  sqlLib.register('inMonths', [Types.duration], (args, ctx) =>
    paren(op(extract('EPOCH', ctx.emit(args[0])), '/', num('2629800.0'))));
  sqlLib.register('inWeeks', [Types.duration], (args, ctx) =>
    paren(op(extract('EPOCH', ctx.emit(args[0])), '/', num('604800.0'))));
  sqlLib.register('inDays', [Types.duration], (args, ctx) =>
    paren(op(extract('EPOCH', ctx.emit(args[0])), '/', num('86400.0'))));
  sqlLib.register('inHours', [Types.duration], (args, ctx) =>
    paren(op(extract('EPOCH', ctx.emit(args[0])), '/', num('3600.0'))));
  sqlLib.register('inMinutes', [Types.duration], (args, ctx) =>
    paren(op(extract('EPOCH', ctx.emit(args[0])), '/', num('60.0'))));
  sqlLib.register('inSeconds', [Types.duration], (args, ctx) =>
    extract('EPOCH', ctx.emit(args[0])));

  // Temporal extraction functions
  sqlLib.register('year', [Types.date], (args, ctx) => extract('YEAR', ctx.emit(args[0])));
  sqlLib.register('year', [Types.datetime], (args, ctx) => extract('YEAR', ctx.emit(args[0])));
  sqlLib.register('month', [Types.date], (args, ctx) => extract('MONTH', ctx.emit(args[0])));
  sqlLib.register('month', [Types.datetime], (args, ctx) => extract('MONTH', ctx.emit(args[0])));
  sqlLib.register('day', [Types.date], (args, ctx) => extract('DAY', ctx.emit(args[0])));
  sqlLib.register('day', [Types.datetime], (args, ctx) => extract('DAY', ctx.emit(args[0])));
  sqlLib.register('hour', [Types.datetime], (args, ctx) => extract('HOUR', ctx.emit(args[0])));
  sqlLib.register('minute', [Types.datetime], (args, ctx) => extract('MINUTE', ctx.emit(args[0])));

  // Type introspection - map PostgreSQL types to Elo type names
  // The operand is written once, in a subquery, and the CASE reads it as _r.v.
  sqlLib.register('typeOf', [Types.any], (args, ctx) => {
    const v = ctx.emit(args[0]);
    const type = cast(call('pg_typeof', rowColumn('v')), 'text');
    const names: Array<[string, string]> = [
      ['integer', 'Int'], ['bigint', 'Int'], ['double precision', 'Float'], ['numeric', 'Float'],
      ['boolean', 'Bool'], ['text', 'String'], ['character varying', 'String'], ['unknown', 'String'],
      ['interval', 'Duration'], ['date', 'DateTime'], ['timestamp without time zone', 'DateTime'],
      ['timestamp with time zone', 'DateTime'],
    ];
    const byName = caseOf(type, names.map(([pg, elo]) => [str(pg), str(elo)] as const), str('Tuple'));
    return subquery(
      caseWhen([[isNull(rowColumn('v')), str('Null')], [like(type, '%[]'), str('List')]], byName),
      fromRow([['v', v]])
    );
  });

  // Null handling
  sqlLib.register('isNull', [Types.any], (args, ctx) => isNull(ctx.emit(args[0])));
sqlLib.register('isNotNull', [Types.any], (args, ctx) => isNotNull(ctx.emit(args[0])));

  // Data path navigation - uses PostgreSQL jsonb #> operator with text array path
  sqlLib.register('fetch', [Types.any, Types.fn], (args, ctx) => {
    const data = ctx.emit(args[0]);
    const path = ctx.emit(args[1]);
    // Convert path array to text array and use jsonb #> operator
    return fetchPath(data, path);
  });
  sqlLib.register('fetch', [Types.any, Types.string], (args, ctx) => {
    const data = ctx.emit(args[0]);
    const key = ctx.emit(args[1]);
    // Wrap string in ARRAY for single-segment path
    return op(cast(paren(data), 'jsonb'), '#>', cast(array([key]), 'text[]'));
  });
  sqlLib.register('fetch', [Types.any, Types.array], (args, ctx) => {
    const data = ctx.emit(args[0]);
    const path = ctx.emit(args[1]);
    // Array is treated as path segments directly
    return fetchPath(data, path);
  });
  sqlLib.register('fetch', [Types.any, Types.object], (args, ctx) => {
    const data = ctx.emit(args[0]);
    const pathsObj = args[1];
    if (pathsObj.type !== 'object_literal') {
      throw new Error('fetch with object requires an object literal');
    }
    // Build jsonb_build_object with key, fetch pairs. The key is interpolated
    // into a SQL string constant, so it must be a safe identifier — exactly as
    // the object_literal emitter requires. A parser-produced key is always an
    // IDENTIFIER token; this only rejects a key injected through the AST API.
    const pairs = pathsObj.properties.map(({ key, value }) => {
      return [key, fetchPath(data, ctx.emit(value))] as const;
    });
    return jsonObject(pairs, 'fetch object key');
  });
  // PostgreSQL has no runtime shape dispatch to offer here, and the mapping
  // form above needs the object *literal* at compile time, so an unknown path
  // type can only be the path form. Registered explicitly rather than left to
  // the arity fallback, which picked the same emitter by accident of
  // declaration order. SQL has no lambdas, so the only way to reach this is a
  // path whose type the checker cannot name; a mapping arriving that way is a
  // cast error PostgreSQL reports at plan time, which is the honest answer.
  sqlLib.register('fetch', [Types.any, Types.any], (args, ctx) =>
    fetchPath(ctx.emit(args[0]), ctx.emit(args[1])));
  sqlLib.register('patch', [Types.any, Types.fn, Types.any], (args, ctx) => {
    const data = ctx.emit(args[0]);
    const path = ctx.emit(args[1]);
    // Use the elo_patch function which handles path creation
    return call('elo_patch', cast(paren(data), 'jsonb'), cast(paren(path), 'text[]'), toJsonb(args[2], ctx));
  });

  // Data merge functions
  sqlLib.register('merge', [Types.any, Types.any], (args, ctx) => {
    const a = ctx.emit(args[0]);
    const b = ctx.emit(args[1]);
    // PostgreSQL jsonb || operator performs shallow merge
    return op(cast(paren(a), 'jsonb'), '||', cast(paren(b), 'jsonb'));
  });
  sqlLib.register('deepMerge', [Types.any, Types.any], (args, ctx) => {
    const a = ctx.emit(args[0]);
    const b = ctx.emit(args[1]);
    return call('elo_deep_merge', cast(paren(a), 'jsonb'), cast(paren(b), 'jsonb'));
  });

  // Error handling - uses elo_fail() PL/pgSQL function that raises an exception
  // As a branch it is a condition, which the compiler asks for with `asRaised`.
  sqlLib.register('fail', [Types.string], (args, ctx) =>
    RAISED.has(args) ? call('elo_raise', ctx.emit(args[0])) : call('elo_fail', ctx.emit(args[0])));

  // Type selectors (information contracts)
  // These use elo_* PL/pgSQL functions that return NULL on parse failure

  // Int - identity for int, truncate for float, parse for string
  sqlLib.register('chr', [Types.int], (args, ctx) => call('CHR', ctx.emit(args[0])));
  sqlLib.register('Int', [Types.int], (args, ctx) => ctx.emit(args[0]));
  sqlLib.register('Int', [Types.float], (args, ctx) => cast(call('TRUNC', ctx.emit(args[0])), 'INTEGER'));
  sqlLib.register('Int', [Types.string], (args, ctx) => call('elo_int', ctx.emit(args[0])));
  sqlLib.register('Int', [Types.any], (args, ctx) => call('elo_int', ctx.emit(args[0])));

  // Float - identity for float, convert for int, parse for string
  sqlLib.register('Float', [Types.float], (args, ctx) => ctx.emit(args[0]));
  sqlLib.register('Float', [Types.int], (args, ctx) => cast(ctx.emit(args[0]), 'DOUBLE PRECISION'));
  sqlLib.register('Float', [Types.string], (args, ctx) => call('elo_float', ctx.emit(args[0])));
  sqlLib.register('Float', [Types.any], (args, ctx) => call('elo_float', ctx.emit(args[0])));

  // Bool - identity for bool, parse "true"/"false" for string
  sqlLib.register('Bool', [Types.bool], (args, ctx) => ctx.emit(args[0]));
  sqlLib.register('Bool', [Types.string], (args, ctx) => call('elo_bool', ctx.emit(args[0])));
  sqlLib.register('Bool', [Types.any], (args, ctx) => call('elo_bool', ctx.emit(args[0])));

  // Date - identity for date, parse ISO for string
  sqlLib.register('Date', [Types.date], (args, ctx) => ctx.emit(args[0]));
  sqlLib.register('Date', [Types.string], (args, ctx) => call('elo_date', ctx.emit(args[0]), timezone(ctx.timezone)));
  sqlLib.register('Date', [Types.any], (args, ctx) => call('elo_date', ctx.emit(args[0]), timezone(ctx.timezone)));

  // Datetime - identity for datetime, parse ISO for string
  sqlLib.register('Datetime', [Types.datetime], (args, ctx) => ctx.emit(args[0]));
  sqlLib.register('Datetime', [Types.string], (args, ctx) => call('elo_datetime', ctx.emit(args[0]), timezone(ctx.timezone)));
  sqlLib.register('Datetime', [Types.any], (args, ctx) => call('elo_datetime', ctx.emit(args[0]), timezone(ctx.timezone)));

  // Duration - identity for duration, parse ISO for string
  sqlLib.register('Duration', [Types.duration], (args, ctx) => ctx.emit(args[0]));
  sqlLib.register('Duration', [Types.string], (args, ctx) => call('elo_duration', ctx.emit(args[0])));
  sqlLib.register('Duration', [Types.any], (args, ctx) => call('elo_duration', ctx.emit(args[0])));

  // Interval - construct from object with start/end properties
  sqlLib.register('Interval', [Types.interval], (args, ctx) => ctx.emit(args[0]));
  // A bound no type speaks for is a text of a record, read as Datetime reads it.
  const intervalOf = (args: IRExpr[], ctx: { emit: (e: IRExpr) => Sql; timezone: string }) => {
    const obj = args[0];
    const datetime = (v: Sql) => call('elo_datetime', v, timezone(ctx.timezone));
    if (obj.type === 'object_literal') {
      const startProp = obj.properties.find(p => p.key === 'start');
      const endProp = obj.properties.find(p => p.key === 'end');
      if (startProp && endProp) {
        const bound = (e: IRExpr) => isDateTimeKind(e) ? ctx.emit(e) : datetime(ctx.emit(e));
        return call('elo_interval', bound(startProp.value), bound(endProp.value));
      }
    }
    const v = paren(ctx.emit(obj));
    return call('elo_interval', datetime(jsonText(v, str('start'))), datetime(jsonText(v, str('end'))));
  };
  sqlLib.register('Interval', [Types.object], (args, ctx) => intervalOf(args, ctx));
  sqlLib.register('Interval', [Types.any], (args, ctx) => intervalOf(args, ctx));

  // Interval accessors
  sqlLib.register('start', [Types.interval], (args, ctx) => call('lower', ctx.emit(args[0])));
  sqlLib.register('end', [Types.interval], (args, ctx) => call('upper', ctx.emit(args[0])));

  // Interval arithmetic
  // Each operand is written once, in a subquery, and the rest refer to it by column.
  sqlLib.register('union', [Types.interval, Types.interval], (args, ctx) =>
    subquery(
      call('elo_interval',
        call('LEAST', call('lower', rowColumn('a')), call('lower', rowColumn('b'))),
        call('GREATEST', call('upper', rowColumn('a')), call('upper', rowColumn('b')))),
      fromRow([['a', ctx.emit(args[0])], ['b', ctx.emit(args[1])]])
    ));
  // PostgreSQL: intersection is *, handle empty case with CASE
  // Use '[]' bounds for the empty case to make lower/upper return the same value
  // Each operand is written once, in a subquery (see union).
  sqlLib.register('intersection', [Types.interval, Types.interval], (args, ctx) =>
    {
    const a = rowColumn('a');
    const b = rowColumn('b');
    const latestStart = call('GREATEST', call('lower', a), call('lower', b));
    return subquery(
      caseWhen([[op(a, '&&', b), op(a, '*', b)]], call('tsrange', latestStart, latestStart, str('[]'))),
      fromRow([['a', ctx.emit(args[0])], ['b', ctx.emit(args[1])]])
    );
  });

  // Duration(Interval) - get the length of an interval
  sqlLib.register('Duration', [Types.interval], (args, ctx) => {
    const v = ctx.emit(args[0]);
    return paren(op(call('upper', v), '-', call('lower', v)));
  });

  // Data - identity for non-strings, parse JSON for strings
  sqlLib.register('Data', [Types.array], (args, ctx) => ctx.emit(args[0]));
  sqlLib.register('Data', [Types.object], (args, ctx) => ctx.emit(args[0]));
  sqlLib.register('Data', [Types.string], (args, ctx) => call('elo_data', ctx.emit(args[0])));
  sqlLib.register('Data', [Types.any], (args, ctx) => call('elo_data', ctx.emit(args[0])));

  // String - convert any value to string (Elo literal format for complex types)
  sqlLib.register('String', [Types.string], (args, ctx) => ctx.emit(args[0]));
  sqlLib.register('String', [Types.int], (args, ctx) => cast(paren(ctx.emit(args[0])), 'TEXT'));
  sqlLib.register('String', [Types.float], (args, ctx) => cast(paren(ctx.emit(args[0])), 'TEXT'));
  sqlLib.register('String', [Types.bool], (args, ctx) => cast(paren(ctx.emit(args[0])), 'TEXT'));
  sqlLib.register('String', [Types.null], () => str('null'));
  sqlLib.register('String', [Types.array], (args, ctx) => call('elo_string', ctx.emit(args[0])));
  sqlLib.register('String', [Types.object], (args, ctx) => call('elo_string', call('to_jsonb', ctx.emit(args[0]))));
  for (const t of [Types.date, Types.datetime, Types.duration]) {
    sqlLib.register('String', [t], (args, ctx) => call('elo_to_string', ctx.emit(args[0])));
  }
  // Not elo_string: that renders, and renders a string *quoted*. Reached with
  // the type unknown it has to convert, like `String:string` does.
  sqlLib.register('String', [Types.any], (args, ctx) => call('elo_to_string', ctx.emit(args[0])));

  // List manipulation functions
  // PostgreSQL doesn't have built-in array_reverse, use subquery with ordinality
  sqlLib.register('reverse', [Types.array], (args, ctx) => {
    const arr = arrayArg(args[0], ctx);
    return aggregatedArray(
      args[0],
      subquery(arrayAggOrdered('elem', 'ord', true), fromNumberedList(arr, 'elem')),
      arr
    );
  });
  sqlLib.register('unique', [Types.array], (args, ctx) => {
    const arr = arrayArg(args[0], ctx);
    return aggregatedArray(
      args[0],
      subquery(arrayAggOrdered('v', 'ord'), fromDistinctList(arr)),
      arr
    );
  });
  // PostgreSQL has no array of arrays. `ARRAY[ARRAY[1, 2], ARRAY[3, 4]]` is a
  // single *two-dimensional* integer[], so UNNEST already yields the four
  // scalars and the second UNNEST this used to emit had an integer to unnest —
  // "function unnest(integer) does not exist". Worse, a ragged list cannot be
  // built at all: `ARRAY[ARRAY[1], ARRAY[2, 3]]` is rejected outright.
  //
  // Concatenating the parts sidesteps both: it never constructs the nested
  // array, so it is exact for a ragged list and for an empty part. Available
  // whenever the list is written in place and its elements are lists, which is
  // every use of `flat` that a nested list could be written for.
  sqlLib.register('flat', [Types.array], (args, ctx) => {
    const outer = args[0];
    if (outer.type === 'array_literal' && outer.elements.every(e => inferType(e).kind === 'array')) {
      if (outer.elements.length === 0) return arrayArg(outer, ctx);
      // An empty part has no element type of its own, so it borrows one from a
      // sibling: `[[], [1, 2]]` concatenates integer arrays.
      const sibling = outer.elements
        .map(e => (e.type === 'array_literal' ? e.elementType : Types.any))
        .find(t => t.kind !== 'any') ?? Types.string;
      const parts = outer.elements.map(e => arrayArg(e, ctx, sibling));
      return parts.reduce((all, part) => call('elo_cat_list', all, part));
    }
    // Otherwise one UNNEST, which flattens a rectangular two-dimensional array
    // in a single step and leaves a flat list alone — the most SQL can do for a
    // value it only sees at runtime.
    const arr = arrayArg(outer, ctx);
    return aggregatedArray(outer, subquery(call('ARRAY_AGG', listName('elem')), fromList(arr, 'elem')), arr);
  });

  // Join list elements with separator
  sqlLib.register('join', [Types.array, Types.string], (args, ctx) =>
    call('elo_join', arrayArg(args[0], ctx), ctx.emit(args[1])));

  // Split string into list. elo_split rather than string_to_array: an empty
  // separator splits into characters, which string_to_array does not do.
  sqlLib.register('split', [Types.string, Types.string], (args, ctx) =>
    call('elo_split', ctx.emit(args[0]), ctx.emit(args[1])));

  // Extract - pattern matching with mustache-style templates
  sqlLib.register('extract', [Types.string, Types.string], (args, ctx) => {
    const template = parseExtractTemplate((args[1] as { value: string }).value);
    const pattern = buildExtractPattern(template);
    // Escape single quotes for SQL string
    const groups = listName('_m');
    const matched = template.fields.map((f, i) => [f, subscript(groups, num(i + 1))] as const);
    const unmatched = template.fields.map(f => [f, keyword('NULL')] as const);
    return subquery(
      caseWhen(
        [[isNotNull(groups), jsonObject(matched, 'extract field')]],
        jsonObject(unmatched, 'extract field')
      ),
      fromMatch(call('regexp_match', ctx.emit(args[0]), str(pattern)))
    );
  });

  // No fallback - unknown functions should fail at compile time
  // (StdLib.emit() will throw if no implementation is found)

  return sqlLib;
}
