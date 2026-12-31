/**
 * The SQL Elo can write.
 *
 * The SQL compiler and its stdlib binding do not build text. They build `Sql`
 * values, and the functions below are the only way to get one: each writes one
 * form of PostgreSQL expression, from operands that are `Sql` already and from
 * names taken in closed lists. There is no function here that turns a string
 * into `Sql` as it stands — a string from the program becomes a string
 * constant (`str`), a validated identifier (`column`, `binding`) or a refusal.
 *
 * So what an emission may contain is decided in this file and nowhere else:
 *
 * * there is no form for a field of an expression. `x.name` is `name(x)` to
 *   PostgreSQL when `x` has no such column, so a field is read with `->>` off
 *   a json value. The only dotted names are `_r.s` and its like, whose two
 *   halves are both literals of this file;
 * * a function is called by a name of `SqlFunction`. `pg_read_file` is a type
 *   error in the compiler's own source;
 * * a pattern (`like`) is a string of the compiler's, never an operand;
 * * every string constant is written by `stringConstant`.
 *
 * `Sql` is the `Code` of this target (`code.ts`): an object that merely looks
 * like one does not type-check, and `toText` refuses anything this file did
 * not make.
 */

import { ATOM, Code, codeKit, digitsOf } from './code';
import { assertSafeDatapathSegment, assertSafeIdentifier, bindingName, sqlColumnName } from './_validate';

/** An SQL expression this file wrote. */
export type Sql = Code<'sql'>;

const kit = codeKit('sql', 'SQL');
const { make, list, listed, at } = kit;
const t = kit.text;

/** What follows FROM in a subquery this file wrote. Not an expression. */
export class SqlFrom {
  private readonly made = true;
  /** @internal */
  constructor(private readonly text: string, key: typeof FROM_KEY) {
    if (key !== FROM_KEY) throw new Error('An SqlFrom value is built with the constructors of sql-code, not from text');
  }
  /** @internal */
  static textOf(from: SqlFrom): string {
    return from.text;
  }
}

// Not exported: holding it is what lets a function build an SqlFrom.
const FROM_KEY = Symbol('sql-from');
const makeFrom = (text: string): SqlFrom => new SqlFrom(text, FROM_KEY);

/** The text of a finished emission. The one way out. */
export function toText(sql: Sql): string {
  return t(sql);
}

// ---------------------------------------------------------------------------
// The closed lists
// ---------------------------------------------------------------------------

/** Every function an emission may call, spelled as it is written. */
const FUNCTIONS = [
  // numbers
  'ABS', 'ROUND', 'FLOOR', 'CEIL', 'SQRT', 'POWER', 'TRUNC', 'LEAST', 'GREATEST',
  // text
  'LENGTH', 'UPPER', 'LOWER', 'TRIM', 'LTRIM', 'RTRIM', 'REVERSE', 'CHR',
  'starts_with', 'regexp_match',
  // lists
  'CARDINALITY', 'MIN', 'MAX', 'SUM', 'AVG', 'STRING_AGG', 'ARRAY_AGG',
  // null
  'COALESCE', 'NULLIF',
  // time
  'date_trunc', 'tsrange', 'lower', 'upper',
  // the timezone of the session, in `timezone` below
  'current_setting',
  // json and types
  'to_jsonb', 'pg_typeof',
  // the prelude
  'elo_repeat', 'elo_position', 'elo_replace', 'elo_replace_all', 'elo_join', 'elo_mod', 'elo_lpad', 'elo_rpad', 'elo_patch', 'elo_deep_merge', 'elo_fail', 'elo_raise', 'elo_or_fail', 'elo_assertion_failed',
  'elo_int', 'elo_float', 'elo_bool', 'elo_date', 'elo_datetime', 'elo_day', 'elo_calendar', 'elo_instant', 'elo_now', 'elo_today', 'elo_duration', 'elo_data',
  'elo_string', 'elo_to_string', 'elo_slice', 'elo_interval', 'elo_substring', 'elo_round', 'elo_split', 'elo_list', 'elo_input', 'elo_cat', 'elo_concat', 'elo_cat_list',
] as const;
export type SqlFunction = typeof FUNCTIONS[number];

/** Every binary operator an emission may use. */
export const OPERATORS = [
  '+', '-', '*', '/', '%',
  '<', '>', '<=', '>=', '=', '<>',
  'AND', 'OR',
  '||', '#', '&', '|', '<<', '>>', '&&',
  '#>', '->>', '#>>',
] as const;
export type SqlOperator = typeof OPERATORS[number];
const ORDERINGS: readonly SqlOperator[] = ['<', '>', '<=', '>='];

/**
 * How tightly each form binds, as PostgreSQL reads it. A constructor gives its
 * result its level and asks for its operands at it, so the parentheses of an
 * operand are written here and not by whoever calls.
 */
const OR = 1;
const AND = 2;
const NOT = 3;
const IS = 4;
/** Not associative: `a = b = c` and `a < b = c` are syntax errors. */
const COMPARISON = 5;
const LIKE = 6;
/** Every operator PostgreSQL has no rule of its own for: `||`, `->>`, `#>`, `&`. */
const OTHER = 7;
const ADDITIVE = 8;
const MULTIPLICATIVE = 9;
const UNARY = 11;
const CAST = 13;
const LEVELS: Record<SqlOperator, number> = {
  '*': MULTIPLICATIVE, '/': MULTIPLICATIVE, '%': MULTIPLICATIVE, '+': ADDITIVE, '-': ADDITIVE,
  '<': COMPARISON, '>': COMPARISON, '<=': COMPARISON, '>=': COMPARISON, '=': COMPARISON, '<>': COMPARISON,
  'AND': AND, 'OR': OR,
  '||': OTHER, '#': OTHER, '&': OTHER, '|': OTHER, '<<': OTHER, '>>': OTHER, '&&': OTHER,
  '#>': OTHER, '->>': OTHER, '#>>': OTHER,
};

/** Every type an emission may cast to, spelled as it is written. */
const TYPES = [
  'integer', 'bigint', 'numeric', 'double precision', 'boolean', 'text', 'date', 'timestamp', 'interval',
  'jsonb', 'INTEGER', 'DOUBLE PRECISION', 'TEXT',
] as const;
export type PgType = typeof TYPES[number];

/** A type, or the array of one. */
export type PgCastType = PgType | `${PgType}[]`;

/** The words that are values. */
const KEYWORDS = ['NULL', 'TRUE', 'FALSE'] as const;
export type SqlKeyword = typeof KEYWORDS[number];

/** What EXTRACT reads. */
const DATE_PARTS = ['EPOCH', 'YEAR', 'MONTH', 'DAY', 'HOUR', 'MINUTE'] as const;
export type SqlDatePart = typeof DATE_PARTS[number];

/** The kinds of constant written as `TYPE '…'`. */
const CONSTANT_TYPES = ['DATE', 'TIMESTAMP', 'INTERVAL'] as const;
export type SqlConstantType = typeof CONSTANT_TYPES[number];

/** The columns of the one-row subquery an emission names its operands in. */
const ROW_COLUMNS = ['s', 'q', 'p', 'a', 'b', 'i', 'v'] as const;
export type RowColumn = typeof ROW_COLUMNS[number];

/** The names an emission gives to the rows of a list. */
const LIST_NAMES = ['v', 'elem', 'ord', '_m'] as const;
export type ListName = typeof LIST_NAMES[number];

/** The names a list is unnested under. */
const ELEMENT_NAMES = ['v', 'elem'] as const;
export type ElementName = typeof ELEMENT_NAMES[number];

/** The patterns LIKE is written with. */
const PATTERNS = ['%[]'] as const;
export type SqlPattern = typeof PATTERNS[number];

const SIGNS = ['-', '+'] as const;

function castType(type: PgCastType): PgCastType {
  const element = type.endsWith('[]') ? type.slice(0, -2) : type;
  listed(TYPES, element as PgType, 'a type');
  return type;
}

// ---------------------------------------------------------------------------
// Values
// ---------------------------------------------------------------------------

/** A number, from its digits. */
export function num(digits: string | number): Sql {
  const text = digitsOf(digits, 'SQL');
  // `-3::text` is `-(3::text)`: a negative number is a sign and a number.
  return make(text, text.startsWith('-') ? UNARY : ATOM);
}

export function keyword(word: SqlKeyword): Sql {
  return make(listed(KEYWORDS, word, 'a keyword'));
}

/**
 * A PostgreSQL string constant for an arbitrary value. The single quote is
 * doubled and the backslash is doubled with an `E'...'` prefix, so the literal
 * cannot be escaped under either `standard_conforming_strings` setting. The
 * prefix is added only when it is needed, so a plain value keeps its bare
 * `'...'` form.
 */
function stringConstant(value: string): string {
  if (typeof value !== 'string') throw new Error(`Invalid string constant for SQL: ${JSON.stringify(value)}`);
  const escaped = value
    .replace(/\\/g, '\\\\').replace(/'/g, "''")
    .replace(/\n/g, '\\n').replace(/\t/g, '\\t').replace(/\r/g, '\\r');
  const prefix = escaped !== value.replace(/'/g, "''") ? 'E' : '';
  return `${prefix}'${escaped}'`;
}

/** A string constant, whatever the string holds. */
export function str(value: string): Sql {
  return make(stringConstant(value));
}

/** `DATE '…'`, `TIMESTAMP '…'`, `INTERVAL '…'`: the value is a string constant. */
export function typedConstant(type: SqlConstantType, value: string): Sql {
  return make(`${listed(CONSTANT_TYPES, type, 'a constant type')} ${stringConstant(value)}`);
}

/** The input. How the host binds it is not known here. */
export function parameter(): Sql {
  return make('$1');
}

/**
 * The columns PostgreSQL adds to every table: where a row is stored and which
 * transactions wrote it. A free name is a column of the data, and these are
 * not data anybody declared.
 */
const SYSTEM_COLUMNS: readonly string[] = ['tableoid', 'xmin', 'cmin', 'xmax', 'cmax', 'ctid'];

/** PostgreSQL keeps 63 bytes of a name (NAMEDATALEN - 1) and drops the rest without a word. */
const LONGEST_NAME = 63;

/**
 * A name as PostgreSQL will read it, or a refusal. Cut at 63 bytes, two names
 * of the program became one, and the inner binding answered for the outer.
 */
function wholeName(emitted: string, name: string, context: string): string {
  // A safe identifier is ASCII, so its length is its bytes.
  if (emitted.length > LONGEST_NAME) {
    throw new Error(
      `Invalid ${context}: '${name.slice(0, 20)}…' is longer than PostgreSQL keeps of a name ` +
      `(${LONGEST_NAME} bytes with its prefix), and a name cut short is another name.`
    );
  }
  return emitted;
}

/** A free name of the program: a column of the data, quoted. */
export function column(name: string, context: string): Sql {
  const quoted = sqlColumnName(name, context);
  if (SYSTEM_COLUMNS.includes(name.toLowerCase())) {
    throw new Error(`Invalid ${context}: '${name}' is a system column of PostgreSQL, not a column of the data.`);
  }
  // Without its two quotes, which are not part of the name.
  wholeName(quoted.slice(1, -1), name, context);
  return make(quoted);
}

/** A name the program binds with `let`. */
export function binding(name: string, context: string): Sql {
  return make(wholeName(bindingName(name, context), name, context));
}

/** A column of the one-row subquery: `_r.s`. */
export function rowColumn(name: RowColumn): Sql {
  return make(`_r.${listed(ROW_COLUMNS, name, 'a row column')}`);
}

/** A row of a list: `v`, `elem`, `ord`. */
export function listName(name: ListName): Sql {
  return make(listed(LIST_NAMES, name, 'a list name'));
}

// ---------------------------------------------------------------------------
// Expressions
// ---------------------------------------------------------------------------

export function paren(x: Sql): Sql {
  return kit.paren(x);
}

export function call(name: SqlFunction, ...args: Sql[]): Sql {
  if (name === 'LEAST' || name === 'GREATEST') refuseTextOrder(args, name === 'LEAST' ? 'min' : 'max');
  return make(`${listed(FUNCTIONS, name, 'a function')}(${list(args)})`);
}

/**
 * The timezone of the program, as the prelude takes it. `local` is the one of
 * the session, and is asked for here: the functions that convert stay a matter
 * of their operands alone, and IMMUTABLE.
 */
export function timezone(name: string): Sql {
  return name === 'local' ? call('current_setting', str('TimeZone')) : str(name);
}

/** `left op right`. */
export function op(left: Sql, operator: SqlOperator, right: Sql): Sql {
  listed(OPERATORS, operator, 'an operator');
  const level = LEVELS[operator];
  // Left-associative: an operand of the same level needs parentheses on the right only.
  const leftMin = level === COMPARISON ? level + 1 : level;
  if (ORDERINGS.includes(operator)) refuseTextOrder([left, right], `'${operator}'`);
  return make(`${at(left, leftMin)} ${operator} ${at(right, level + 1)}`, level);
}

/** `left->>right`, written without spaces. */
export function jsonText(left: Sql, right: Sql): Sql {
  return make(`${at(left, OTHER)}->>${at(right, OTHER + 1)}`, OTHER);
}

/**
 * The same code, marked as a field read as text whose type nothing says. A
 * list of two of them is marked too, and a cast is a new piece of code.
 */
export function textOfUnknownType(read: Sql): Sql {
  t(read);
  return kit.unproven(read);
}

const readAsText = (x: Sql): boolean => x.unproven === true;

/**
 * Two fields read as text are ordered as text, `'10'` before `'9.5'`, and
 * PostgreSQL says nothing. One of them against a number is its own refusal
 * already. So the forms that order refuse two of them.
 */
function refuseTextOrder(operands: readonly Sql[], what: string): void {
  if (operands.filter(readAsText).length < 2) return;
  throw new Error(
    `${what} would order two fields whose type is not known, and SQL reads such a field as text: ` +
    "'10' comes before '9.5'. Say what they are, as in Int(_.id) < Float(_.price), or declare the type of the input."
  );
}

/** A list that is about to be ordered: sorted, or asked for its least or greatest. */
export function ordered(items: Sql, what: 'sort' | 'min' | 'max'): Sql {
  t(items);
  listed(['sort', 'min', 'max'], what, 'an ordering');
  if (readAsText(items)) refuseTextOrder([items, items], what);
  return items;
}

/**
 * A unary `-` or `+` in front of an operand.
 *
 * The operand is parenthesised when it is a binary operation, and also when it
 * starts with the same sign: `- -1` written as `--1` is a comment in SQL.
 */
export function sign(which: '-' | '+', operand: Sql): Sql {
  const text = at(operand, UNARY);
  listed(SIGNS, which, 'a sign');
  const again = operand.level >= UNARY && text.startsWith(which);
  return make(again ? `${which}(${text})` : `${which}${text}`, UNARY);
}

export function not(operand: Sql): Sql {
  return make(`NOT ${at(operand, NOT)}`, NOT);
}

export function isNull(operand: Sql): Sql {
  return make(`${at(operand, IS + 1)} IS NULL`, IS);
}

export function isNotNull(operand: Sql): Sql {
  return make(`${at(operand, IS + 1)} IS NOT NULL`, IS);
}

/** `a IS DISTINCT FROM b`: whether two values differ, where null is a value like another. */
export function isDistinct(left: Sql, right: Sql): Sql {
  return make(`${at(left, IS + 1)} IS DISTINCT FROM ${at(right, IS + 1)}`, IS);
}

export function isNotDistinct(left: Sql, right: Sql): Sql {
  return make(`${at(left, IS + 1)} IS NOT DISTINCT FROM ${at(right, IS + 1)}`, IS);
}

/** `x IS NOT TRUE`: a condition that does not hold, null included. */
export function isNotTrue(operand: Sql): Sql {
  return make(`${at(operand, IS + 1)} IS NOT TRUE`, IS);
}

/** `x::type`. */
export function cast(x: Sql, type: PgCastType): Sql {
  return make(`${at(x, CAST)}::${castType(type)}`, CAST);
}

/** `x AT TIME ZONE 'timezone'`: a calendar date as the instant it is there. */
export function atTimezone(x: Sql, name: string): Sql {
  return make(`${at(x, ATOM)} AT TIME ZONE ${t(timezone(name))}`, OTHER);
}

/** `CAST(x AS type)`. */
export function castAs(x: Sql, type: PgType): Sql {
  return make(`CAST(${t(x)} AS ${listed(TYPES, type, 'a type')})`);
}

/** `ARRAY[a, b]`. */
export function array(elements: readonly Sql[]): Sql {
  const written = make(`ARRAY[${list(elements)}]`);
  return elements.filter(readAsText).length >= 2 ? kit.unproven(written) : written;
}

/** `x[i]`. */
export function subscript(x: Sql, index: Sql): Sql {
  return make(`${at(x, ATOM)}[${t(index)}]`);
}

/** `x = ANY(list)`. */
export function equalsAny(x: Sql, items: Sql): Sql {
  return make(`${at(x, COMPARISON + 1)} = ANY(${t(items)})`, COMPARISON);
}

/** `x LIKE 'pattern'`. The pattern is the compiler's, and a constant. */
export function like(x: Sql, pattern: SqlPattern): Sql {
  return make(`${at(x, LIKE + 1)} LIKE ${stringConstant(listed(PATTERNS, pattern, 'a pattern'))}`, LIKE);
}

/** `CASE WHEN c THEN v … ELSE e END`. */
export function caseWhen(branches: ReadonlyArray<readonly [Sql, Sql]>, otherwise: Sql): Sql {
  const whens = branches.map(([condition, value]) => `WHEN ${t(condition)} THEN ${t(value)}`).join(' ');
  return make(`CASE ${whens} ELSE ${t(otherwise)} END`);
}

/** `CASE x WHEN a THEN v … ELSE e END`. */
export function caseOf(subject: Sql, branches: ReadonlyArray<readonly [Sql, Sql]>, otherwise: Sql): Sql {
  const whens = branches.map(([match, value]) => `WHEN ${t(match)} THEN ${t(value)}`).join(' ');
  return make(`CASE ${t(subject)} ${whens} ELSE ${t(otherwise)} END`);
}

export function extract(part: SqlDatePart, from: Sql): Sql {
  return make(`EXTRACT(${listed(DATE_PARTS, part, 'a date part')} FROM ${t(from)})`);
}

/** `SUBSTRING(x FROM start)` or `SUBSTRING(x FROM start FOR count)`. */
export function substring(x: Sql, start: Sql, count?: Sql): Sql {
  return make(`SUBSTRING(${t(x)} FROM ${t(start)}${count === undefined ? '' : ` FOR ${t(count)}`})`);
}

/** `ARRAY_AGG(value ORDER BY order)`. */
export function arrayAggOrdered(value: ListName, order: ListName, descending = false): Sql {
  listed(LIST_NAMES, value, 'a list name');
  listed(LIST_NAMES, order, 'a list name');
  return make(`ARRAY_AGG(${value} ORDER BY ${order}${descending === true ? ' DESC' : ''})`);
}

/** `jsonb_build_object('k', v, …)`: a key is an identifier, written as a constant. */
export function jsonObject(properties: ReadonlyArray<readonly [string, Sql]>, context: string): Sql {
  const args = properties.map(([key, value]) => `'${assertSafeIdentifier(key, context)}', ${t(value)}`);
  return make(`jsonb_build_object(${args.join(', ')})`);
}

/** `ARRAY['a', 0]`: the segments of a path, each a key or an index. */
export function pathArray(segments: ReadonlyArray<string | number>): Sql {
  const emitted = segments.map(segment => {
    const safe = assertSafeDatapathSegment(segment);
    return typeof safe === 'string' ? `'${safe}'` : safe.toString();
  });
  return make(`ARRAY[${emitted.join(', ')}]`);
}

/** `assertFails` has no SQL: a failure there ends the session. */
export function assertFailsUnsupported(): Sql {
  return make('TRUE /* assertFails not supported in SQL */');
}

// ---------------------------------------------------------------------------
// Subqueries
// ---------------------------------------------------------------------------

/**
 * The end of every one-row subquery an operand is named in. PostgreSQL writes
 * a subquery of one row back into the query around it, once per use of its
 * columns: names built on one another then double at each step, in the planner,
 * with a copy of the input in each. A subquery with an OFFSET is left alone.
 */
const ONCE = ' OFFSET 0';

/** `(SELECT value FROM from)`. */
export function subquery(value: Sql, from: SqlFrom): Sql {
  if (!(from instanceof SqlFrom)) throw new Error('Not an SqlFrom value: SQL is built with the constructors of sql-code');
  return make(`(SELECT ${t(value)} FROM ${SqlFrom.textOf(from)})`);
}

/** `(SELECT a AS s, b AS q) AS _r`: operands named once, to be used many times. */
export function fromRow(columns: ReadonlyArray<readonly [RowColumn, Sql]>): SqlFrom {
  const items = columns.map(([name, value]) => `${t(value)} AS ${listed(ROW_COLUMNS, name, 'a row column')}`);
  return makeFrom(`(SELECT ${items.join(', ')}${ONCE}) AS _r`);
}

/** `UNNEST(list) AS v`. */
export function fromList(items: Sql, name: ElementName): SqlFrom {
  return makeFrom(`UNNEST(${t(items)}) AS ${listed(ELEMENT_NAMES, name, 'an element name')}`);
}

/** `UNNEST(list) WITH ORDINALITY AS t(elem, ord)`. */
export function fromNumberedList(items: Sql, name: ElementName): SqlFrom {
  return makeFrom(`UNNEST(${t(items)}) WITH ORDINALITY AS t(${listed(ELEMENT_NAMES, name, 'an element name')}, ord)`);
}

/** The first row of each distinct value of a list, in the list's order. */
export function fromDistinctList(items: Sql): SqlFrom {
  return makeFrom(
    `(SELECT DISTINCT ON (v) v, ord FROM UNNEST(${t(items)}) WITH ORDINALITY AS t(v, ord) ORDER BY v, ord) sub`
  );
}

/** `(SELECT match) AS _t(_m)`: the groups of one regular expression match. */
export function fromMatch(match: Sql): SqlFrom {
  return makeFrom(`(SELECT ${t(match)}${ONCE}) AS _t(_m)`);
}

/**
 * A chain of `let`. SQL cannot reference an alias within the same SELECT list,
 * so each binding gets its own scope and they are nested.
 *
 * Written flat rather than by recursion: the number of bindings is the
 * author's, and no depth guard counts them.
 */
export function letChain(bindings: ReadonlyArray<readonly [string, Sql]>, body: Sql): Sql {
  const closings = bindings.map(([name, value]) =>
    ` FROM (SELECT ${t(value)} AS ${wholeName(bindingName(name, 'let binding name'), name, 'let binding name')}${ONCE}) AS _let)`);
  return make('(SELECT '.repeat(bindings.length) + t(body) + closings.reverse().join(''));
}
