/**
 * The Python Elo can write.
 *
 * The Python compiler and its stdlib binding do not build text. They build
 * `Python` values, and the functions below are the only way to get one: each
 * writes one form of expression, from operands that are `Python` already and
 * from names taken in closed lists. A string from the program becomes a string
 * literal (`str`), a name that was checked (`name`), or a refusal.
 *
 * So what an emission may contain is decided in this file and nowhere else:
 *
 * * every string literal is written by `pythonString`, a regular expression
 *   included;
 * * a function is called by a name of `FUNCTIONS`: `eval`, `exec`, `getattr`,
 *   `__import__` and `open` have no spelling;
 * * a method or an attribute is reached by a name of `METHODS` or
 *   `PROPERTIES`, so no emission reads a dunder;
 * * a helper is called by a name the prelude defines;
 * * a subscript is one of the fixed shapes below, never `x[k]` on a key of
 *   the program.
 */

import { ATOM, Code, codeKit, digitsOf } from './code';
import { PY_HELPERS } from '../runtime';
import { ownEntry } from '../lookup';
import { assertSafeDatapathSegment, assertSafeIdentifier, bindingName } from './_validate';

/** A Python expression this file wrote. */
export type Python = Code<'python'>;

const kit = codeKit('python', 'Python');
const { make, list, listed, proven, at, provenAt } = kit;
/** Every operand of a native call must be of a known kind. */
const provenList = (items: readonly Python[], what: string): string => items.map(x => proven(x, what)).join(', ');
const t = kit.text;

// ---------------------------------------------------------------------------
// The closed lists
// ---------------------------------------------------------------------------

/** Every function an emission may call that is not a `k` or `p` helper. */
const FUNCTIONS = [
  // builtins
  'abs', 'len', 'str', 'min', 'max', 'list', 'reversed', 'map', 'filter', 'any', 'all', 'next',
  // modules the prelude imports
  'math.floor', 'math.ceil',
  // the prelude's own
  '_elo_dt', 'EloInterval', 'EloDuration.from_iso', 'EloDuration.from_timedelta',
  '_elo_start_of_day', '_elo_end_of_day', '_elo_start_of_week', '_elo_end_of_week',
  '_elo_start_of_month', '_elo_end_of_month', '_elo_start_of_quarter', '_elo_end_of_quarter',
  '_elo_start_of_year', '_elo_end_of_year',
] as const;
export type PythonFunction = typeof FUNCTIONS[number];

/** Every method an emission may call on a value. */
const METHODS = [
  'upper', 'lower', 'strip', 'lstrip', 'rstrip', 'startswith', 'endswith', 'replace',
  'in_years', 'in_quarters', 'in_months', 'in_weeks', 'in_days', 'in_hours', 'in_minutes', 'in_seconds',
] as const;
export type PythonMethod = typeof METHODS[number];

/** Every attribute an emission may read. */
const PROPERTIES = ['year', 'month', 'day', 'hour', 'minute', 'start', 'end'] as const;
export type PythonProperty = typeof PROPERTIES[number];

/** Every binary operator an emission may use. */
export const OPERATORS = ['+', '-', '*', '/', '%', '<', '>', '<=', '>=', '==', '!=', 'and', 'or'] as const;
export type PythonOperator = typeof OPERATORS[number];

/**
 * The operators that mean the same on a value of any kind: they read
 * truthiness. Every other one is a method of the value's class, so its
 * operands must be of a known kind.
 */
const ANY_VALUE_OPERATORS: readonly PythonOperator[] = ['and', 'or'];

/**
 * How tightly each operator binds, as Python reads it. `op` gives its result
 * this level and asks for its operands at it, so the parentheses of an operand
 * are written here and not by whoever calls.
 */
const LEVELS: Record<PythonOperator, number> = {
  '*': 9, '/': 9, '%': 9, '+': 8, '-': 8,
  '<': 4, '>': 4, '<=': 4, '>=': 4, '==': 4, '!=': 4,
  'and': 2, 'or': 1,
};
/** `a < b < c` is a chain, `a < b and b < c`: a comparison takes no comparison on either side. */
const COMPARISON = 4;
const NOT = 3;
const NEGATIVE = 10;
const LAMBDA = 0;

const KEYWORDS = ['None', 'True', 'False'] as const;
export type PythonKeyword = typeof KEYWORDS[number];

/** The words an emission writes as strings of its own: the modes of a schema. */
const WORDS = ['closed', 'ignored', 'typed'] as const;
export type PythonWord = typeof WORDS[number];

/** A `k` or `p` helper the prelude defines, which is a function of that name. */
function helperName(value: string): string {
  if (typeof value !== 'string' || !/^[kp][A-Z][A-Za-z0-9]*$/.test(value) || ownEntry(PY_HELPERS, value) === undefined) {
    throw new Error(`${JSON.stringify(value)} is not a helper of the Python prelude`);
  }
  return value;
}

// ---------------------------------------------------------------------------
// Values
// ---------------------------------------------------------------------------

/** A number, from its digits. */
export function num(digits: string | number): Python {
  const text = digitsOf(digits, 'Python');
  // `1.x` does not parse: a number is everything an atom is but a receiver.
  return make(text, text.startsWith('-') ? NEGATIVE : ATOM - 1);
}

export function keyword(value: PythonKeyword): Python {
  return make(listed(KEYWORDS, value, 'a keyword'));
}

/**
 * A double-quoted Python string for an arbitrary value. It has no prefix, so
 * nothing in it is a format field, and every escape JSON writes is one Python
 * reads the same way.
 */
function pythonString(value: string): string {
  if (typeof value !== 'string') throw new Error(`Invalid string literal for Python: ${JSON.stringify(value)}`);
  return JSON.stringify(value);
}

/** A string literal, whatever the string holds. */
export function str(value: string): Python {
  return make(pythonString(value));
}

/** One of the compiler's own words, as a string. */
export function word(value: PythonWord): Python {
  return make(`"${listed(WORDS, value, 'a word')}"`);
}

/** The kind of a value, as the operand check names it: `'Int'`. */
export function kind(value: string): Python {
  if (typeof value !== 'string' || !/^[A-Za-z]+$/.test(value)) {
    throw new Error(`Invalid kind for Python: ${JSON.stringify(value)}`);
  }
  return make(`'${value}'`);
}

/** A key of the program, which is an identifier, as a string. */
export function identifierString(value: string, context: string): Python {
  return make(pythonString(assertSafeIdentifier(value, context)));
}

/** A name the program binds, or the input `_`. */
export function name(value: string, context: string): Python {
  return make(bindingName(value, context));
}

/** The parser a type definition binds: `_p_Name`. */
export function parserName(value: string, context: string): Python {
  return make(`_p_${bindingName(value, context)}`);
}

/** A helper of the prelude, as a value: `pInt`. */
export function helper(value: string): Python {
  return make(helperName(value));
}

// ---------------------------------------------------------------------------
// Expressions
// ---------------------------------------------------------------------------

export function paren(x: Python): Python {
  return kit.paren(x);
}

/** `kName(a, b)`. */
export function helperCall(value: string, ...args: Python[]): Python {
  return make(`${helperName(value)}(${list(args)})`);
}

/** `len(a)`, `math.floor(a)`. */
export function call(value: PythonFunction, ...args: Python[]): Python {
  return make(`${listed(FUNCTIONS, value, 'a function')}(${provenList(args, value)})`);
}

/** `x.method(a, b)`. */
export function method(receiver: Python, value: PythonMethod, ...args: Python[]): Python {
  return make(`${provenAt(receiver, `.${value}`, ATOM)}.${listed(METHODS, value, 'a method')}(${provenList(args, `.${value}`)})`);
}

/** `x.year`. */
export function property(receiver: Python, value: PythonProperty): Python {
  return make(`${provenAt(receiver, `.${value}`, ATOM)}.${listed(PROPERTIES, value, 'a property')}`);
}

/** `left op right`. */
export function op(left: Python, operator: PythonOperator, right: Python): Python {
  listed(OPERATORS, operator, 'an operator');
  const level = LEVELS[operator];
  const read = (x: Python, min: number): string =>
    ANY_VALUE_OPERATORS.includes(operator) ? at(x, min) : provenAt(x, operator, min);
  // Left-associative: an operand of the same level needs parentheses on the right only.
  const leftMin = level === COMPARISON ? level + 1 : level;
  return make(`${read(left, leftMin)} ${operator} ${read(right, level + 1)}`, level);
}

/** `-x`. */
export function negative(operand: Python): Python {
  return make(`-${provenAt(operand, '-', NEGATIVE)}`, NEGATIVE);
}

/** `not x`. */
export function not(operand: Python): Python {
  return make(`not ${at(operand, NOT)}`, NOT);
}

/** `(x is None)`. */
export function isNone(operand: Python): Python {
  return make(`(${at(operand, COMPARISON + 1)} is None)`);
}

/** `(x is not None)`. */
export function isNotNone(operand: Python): Python {
  return make(`(${at(operand, COMPARISON + 1)} is not None)`);
}

/** `(part in whole)`. */
export function isIn(part: Python, whole: Python): Python {
  return make(`(${provenAt(part, 'in', COMPARISON + 1)} in ${provenAt(whole, 'in', COMPARISON + 1)})`);
}

/** `((a) if (c) else (b))`. */
export function conditional(condition: Python, then: Python, otherwise: Python): Python {
  return make(`((${t(then)}) if (${t(condition)}) else (${t(otherwise)}))`);
}

/** `[a, b]`. */
export function array(elements: readonly Python[]): Python {
  return make(`[${list(elements)}]`);
}

/** `(a, b)`: an entry of a table the prelude reads. Two elements at least. */
export function tuple(...elements: Python[]): Python {
  if (elements.length < 2) throw new Error('A tuple needs two elements at least');
  return make(`(${list(elements)})`);
}

/** `{"k": v}`. */
export function dict(properties: ReadonlyArray<readonly [string, Python]>): Python {
  return make(`{${properties.map(([key, value]) => `${pythonString(key)}: ${t(value)}`).join(', ')}}`);
}

/** `["a", 0]`: the segments of a path, each a key or an index. */
export function pathArray(segments: ReadonlyArray<string | number>): Python {
  const emitted = segments.map(segment => {
    const safe = assertSafeDatapathSegment(segment);
    return typeof safe === 'string' ? pythonString(safe) : safe.toString();
  });
  return make(`[${emitted.join(', ')}]`);
}

/** `lambda a, b: body`. */
export function lambda(params: readonly string[], body: Python, context: string): Python {
  return make(`lambda ${params.map(p => bindingName(p, context)).join(', ')}: ${t(body)}`, LAMBDA);
}

/** `lambda: body`. */
export function thunk(body: Python): Python {
  return make(`lambda: ${t(body)}`, LAMBDA);
}

// ---------------------------------------------------------------------------
// Fixed shapes
// ---------------------------------------------------------------------------

/** `functools.reduce(fn, xs, initial)`. The initial value is handed to `fn` as it is: it may be of any kind. */
export function reduceOf(items: Python, fn: Python, initial: Python): Python {
  return make(`functools.reduce(${t(fn)}, ${proven(items, 'functools.reduce')}, ${t(initial)})`);
}

/** `x[::-1]`. */
export function reversedOf(sequence: Python): Python {
  return make(`${provenAt(sequence, 'a slice', ATOM)}[::-1]`);
}

/** `x[a:b]`. */
export function slice(sequence: Python, from: Python, to: Python): Python {
  return make(`${provenAt(sequence, 'a slice', ATOM)}[${provenAt(from, 'a slice', LAMBDA + 1)}:${provenAt(to, 'a slice', LAMBDA + 1)}]`);
}

/** An element of a value that may not be a list, or None. */
export function elementOfAny(items: Python, index: Python): Python {
  return make(
    '(lambda a, i: a[i] if isinstance(a, list) and isinstance(i, int) and not isinstance(i, bool) ' +
    `and 0 <= i < len(a) else None)(${t(items)}, ${t(index)})`
  );
}

/** The elements of a list, each once, by Elo's equality. */
export function uniqueOf(items: Python): Python {
  return make(`(lambda a: [x for i, x in enumerate(a) if not any(${helperName('kEq')}(x, a[j]) for j in range(i))])(${proven(items, 'a comprehension')})`);
}

/** A list with the lists it holds opened, one level. */
export function flattened(items: Python): Python {
  // The list is an argument, as in uniqueOf: Python refuses an assignment
  // expression, which is what a `let` is, in the iterable of a comprehension.
  return make(`(lambda a: [x for sub in a for x in (sub if isinstance(sub, list) else [sub])])(${proven(items, 'a comprehension')})`);
}

/** `({**a, **b})`. */
export function merged(left: Python, right: Python): Python {
  return make(`({**${provenAt(left, '**', COMPARISON + 1)}, **${provenAt(right, '**', COMPARISON + 1)}})`);
}

/** `lambda x: kFetch(x, path)`: what `sortBy` orders by, given a path. */
export function fetcher(path: Python): Python {
  return make(`lambda x: ${helperName('kFetch')}(x, ${t(path)})`, LAMBDA);
}

/** Today, at midnight. */
export function today(): Python {
  return make('_elo_dt(_dt.datetime.now().year, _dt.datetime.now().month, _dt.datetime.now().day)');
}

/** This instant. */
export function now(): Python {
  return make('_dt.datetime.now()');
}

/** The first alternative that is not None, the last one otherwise. */
export function firstPresent(alternatives: readonly Python[]): Python {
  if (alternatives.length === 0) throw new Error('An alternative needs at least one branch');
  if (alternatives.length === 1) return make(t(alternatives[0]), alternatives[0].level);
  let result = t(alternatives[alternatives.length - 1]);
  for (let i = alternatives.length - 2; i >= 0; i--) {
    result = `(_alt${i}) if (_alt${i} := ${t(alternatives[i])}) is not None else (${result})`;
  }
  return make(`(${result})`);
}

/**
 * The fields a template finds in a string, as a dict; every field None when
 * the string does not hold the separators in order. `kExtract` finds each
 * separator at its first occurrence after the one before, in one pass.
 */
export function matchFields(separators: readonly string[], fields: readonly string[], subject: Python): Python {
  const keys = fields.map(f => pythonString(assertSafeIdentifier(f, 'extract field')));
  const matched = keys.map((key, i) => `${key}: _m[${Number(i).toString()}]`).join(', ');
  const unmatched = keys.map(key => `${key}: None`).join(', ');
  return make(
    `(lambda _m: {${matched}} if _m is not None else {${unmatched}})` +
    `(${helperName('kExtract')}(${t(subject)}, [${separators.map(pythonString).join(', ')}]))`
  );
}

/** `(a := 1, b := 2, body)[-1]`: a chain of `let`. */
export function letBlock(bindings: ReadonlyArray<readonly [string, Python]>, body: Python): Python {
  const assignments = bindings.map(([bound, value]) => `${bindingName(bound, 'let binding name')} := ${t(value)}`);
  return make(`(${[...assignments, t(body)].join(', ')})[-1]`);
}

/** Type definitions: each binds its parser, and the function that applies it. */
export function typedefBlock(definitions: ReadonlyArray<readonly [string, Python]>, body: Python): Python {
  const declarations = definitions.flatMap(([defined, parser]) => {
    const safe = bindingName(defined, 'typedef name');
    return [`_p_${safe} := ${t(parser)}`, `${safe} := lambda v: ${helperName('pUnwrap')}(_p_${safe}(v, ''))`];
  });
  return make(`(${[...declarations, t(body)].join(', ')})[-1]`);
}

/** A `guard` or `check`: each condition raises when it does not hold. */
export function guardBlock(
  guardType: 'guard' | 'check',
  constraints: ReadonlyArray<{ label?: string; condition: Python; message: string }>,
  body: Python
): Python {
  listed(['guard', 'check'] as const, guardType, 'a kind of guard');
  const checks = constraints.map(({ label, condition, message }) => {
    const labelled = label ? pythonString(label) : 'None';
    return `${helperName('pAssert')}(${t(condition)}, "${guardType}", ${labelled}, ${pythonString(message)})`;
  });
  return make(`(${[...checks, t(body)].join(', ')})[-1]`);
}

// ---------------------------------------------------------------------------
// The way out
// ---------------------------------------------------------------------------

/** The same code, as a value whose kind is not known: see `proven` in `code.ts`. The walk says so. */
export function unproven(x: Python): Python {
  return kit.unproven(x);
}

/** The text of an expression, for a test or a tool that reads it. */
export function toText(python: Python): string {
  return t(python);
}

/** A whole program: a lambda of the input; `execute` calls it with None. */
export function program(body: Python, execute: boolean): string {
  return `(lambda _: ${t(body)})${execute ? '(None)' : ''}`;
}
