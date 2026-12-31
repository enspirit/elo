/**
 * The JavaScript Elo can write.
 *
 * The JavaScript compiler and its stdlib binding do not build text. They build
 * `Js` values, and the functions below are the only way to get one: each
 * writes one form of expression, from operands that are `Js` already and from
 * names taken in closed lists. There is no function here that turns a string
 * into `Js` as it stands — a string from the program becomes a string literal
 * (`str`), a validated and prefixed identifier (`name`) or a refusal.
 *
 * So what an emission may contain is decided in this file and nowhere else:
 *
 * * there is no computed member access. A property is read by a name of
 *   `PROPERTIES`, a method called by a name of `METHODS`, and an element taken
 *   at a number (`element`). A key of the program is read by `kMember`, whose
 *   guard is in the prelude;
 * * a global is reached only as one of `GLOBAL_FUNCTIONS`. `constructor`,
 *   `globalThis`, `Function` and `process` have no spelling;
 * * a helper is called by a name the prelude defines;
 * * there is no regex literal, and no regular expression: `matchFields` hands
 *   `kExtract` the separators of a template as strings
 *   literal like any other, so nothing in it can close it;
 * * every statement is one of a few fixed shapes (`block`, `guarded`, `fail`).
 *
 * `Js` is checked where it is used, when Elo is built and when it runs.
 */

import type { DigMode } from '../stdlib';
import { ATOM, Code, codeKit, digitsOf } from './code';
import { JS_HELPERS, helpersFor } from '../runtime';
import { DEFAULT_LIMITS, Limits } from '../limits';
import { ownEntry } from '../lookup';
import { assertNumericLiteral, assertSafeDatapathSegment, assertSafeIdentifier, bindingName } from './_validate';

/** A JavaScript expression this file wrote. */
export type Js = Code<'js'>;

const kit = codeKit('js', 'JavaScript');
const { make, list, listed, proven, at, provenAt } = kit;
/** Every operand of a native call must be of a known kind. */
const provenList = (items: readonly Js[], what: string): string => items.map(x => proven(x, what)).join(', ');
const t = kit.text;

// ---------------------------------------------------------------------------
// The closed lists
// ---------------------------------------------------------------------------

/** Every global function an emission may call. */
const GLOBAL_FUNCTIONS = [
  'DateTime.fromISO', 'Duration.fromISO', 'Duration.fromMillis', 'Interval.fromDateTimes',
  'Math.min', 'Math.max', 'Math.abs', 'Math.floor', 'Math.ceil', 'Math.trunc',
  'String',
] as const;
export type JsGlobalFunction = typeof GLOBAL_FUNCTIONS[number];

/** Every method an emission may call on a value. */
const METHODS = [
  // Luxon
  'startOf', 'endOf', 'plus', 'minus', 'toMillis', 'toUTC', 'diff',
  // lists
  'concat', 'map', 'filter', 'some', 'every', 'find', 'reverse', 'join', 'flat',
  // text
  'toUpperCase', 'toLowerCase', 'trim', 'trimStart', 'trimEnd', 'startsWith', 'endsWith',
  'split', 'slice',
] as const;
export type JsMethod = typeof METHODS[number];

/** Every property an emission may read by name. */
const PROPERTIES = ['length', 'year', 'month', 'day', 'hour', 'minute', 'start', 'end'] as const;
export type JsProperty = typeof PROPERTIES[number];

/** Every binary operator an emission may use. */
export const OPERATORS = ['+', '-', '*', '/', '<', '>', '<=', '>=', '==', '!=', '===', '!==', '&&', '||', '??'] as const;
export type JsOperator = typeof OPERATORS[number];

/**
 * The operators that mean the same on a value of any kind: they compare
 * identities or read truthiness, and call nothing of the value. Every other
 * operator coerces, so its operands must be of a known kind.
 */
const ANY_VALUE_OPERATORS: readonly JsOperator[] = ['===', '!==', '&&', '||', '??'];

/**
 * How tightly each operator binds, as JavaScript reads it. `op` gives its
 * result this level and asks for its operands at it, so the parentheses of an
 * operand are written here and not by whoever calls.
 */
const LEVELS: Record<JsOperator, number> = {
  '*': 12, '/': 12, '+': 11, '-': 11,
  '<': 9, '>': 9, '<=': 9, '>=': 9,
  '==': 8, '!=': 8, '===': 8, '!==': 8,
  '&&': 4, '||': 3, '??': 2,
};
const UNARY = 14;
const ARROW = 1;

const KEYWORDS = ['null', 'true', 'false'] as const;
export type JsKeyword = typeof KEYWORDS[number];

/** The words an emission writes between single quotes: units, modes, the empty path. */
const WORDS = ['', 'day', 'week', 'month', 'quarter', 'year', 'closed', 'ignored', 'typed'] as const;
export type JsWord = typeof WORDS[number];

const SIGNS = ['-', '+'] as const;

/** A helper the prelude defines. */
function helperName(name: string): string {
  if (typeof name !== 'string' || ownEntry(JS_HELPERS, name) === undefined) {
    throw new Error(`${JSON.stringify(name)} is not a helper of the JavaScript prelude`);
  }
  return name;
}

// ---------------------------------------------------------------------------
// Values
// ---------------------------------------------------------------------------

/** A number, from its digits. */
export function num(digits: string | number): Js {
  const text = digitsOf(digits, 'JavaScript');
  // `1.x` does not parse: a number is everything an atom is but a receiver.
  return make(text, text.startsWith('-') ? UNARY : ATOM - 1);
}

export function keyword(word: JsKeyword): Js {
  return make(listed(KEYWORDS, word, 'a keyword'));
}

const UNSAFE_IN_A_PAGE: Record<string, string> = {
  '<': '\\u003C', '>': '\\u003E', '\u2028': '\\u2028', '\u2029': '\\u2029',
};

/**
 * A double-quoted JavaScript string for an arbitrary value: the one writer of
 * string literals. JSON's escapes are JavaScript's; on top of them `<` and `>`
 * are escaped, so that an emission inlined in a page by its host cannot close
 * the script element, and U+2028 and U+2029, which ended a line before ES2019.
 */
function jsString(value: string): string {
  if (typeof value !== 'string') throw new Error(`Invalid string literal for JavaScript: ${JSON.stringify(value)}`);
  return JSON.stringify(value).replace(/[<>\u2028\u2029]/g, c => UNSAFE_IN_A_PAGE[c]);
}

/** A string literal, whatever the string holds. */
export function str(value: string): Js {
  return make(jsString(value));
}

/** One of the compiler's own words, between single quotes. */
export function word(value: JsWord): Js {
  return make(`'${listed(WORDS, value, 'a word')}'`);
}

/** The kind of a value, as the operand check names it: `'Int'`. */
export function kind(value: string): Js {
  if (typeof value !== 'string' || !/^[A-Za-z]+$/.test(value)) {
    throw new Error(`Invalid kind for JavaScript: ${JSON.stringify(value)}`);
  }
  return make(`'${value}'`);
}

/** A name the program binds, or the input `_`. */
export function name(value: string, context: string): Js {
  return make(bindingName(value, context));
}

/** The parser a type definition binds: `_p_Name`. */
export function parserName(value: string, context: string): Js {
  return make(`_p_${bindingName(value, context)}`);
}

/** A helper of the prelude, as a value. */
export function helper(value: string): Js {
  return make(helperName(value));
}

/** How a calendar date is carried on Luxon: see `kIsCalendar` in the helpers. */
export function calendarDate(): Js {
  return make('{ zone: "utc", outputCalendar: "gregory" }');
}

// ---------------------------------------------------------------------------
// Expressions
// ---------------------------------------------------------------------------

export function paren(x: Js): Js {
  return kit.paren(x);
}

/** `kName(a, b)`. */
export function helperCall(value: string, ...args: Js[]): Js {
  return make(`${helperName(value)}(${list(args)})`);
}

/** `Math.min(a, b)`. */
export function globalCall(value: JsGlobalFunction, ...args: Js[]): Js {
  return make(`${listed(GLOBAL_FUNCTIONS, value, 'a global function')}(${provenList(args, value)})`);
}

/** `x.method(a, b)`. */
export function method(receiver: Js, value: JsMethod, ...args: Js[]): Js {
  return make(`${provenAt(receiver, `.${value}`, ATOM)}.${listed(METHODS, value, 'a method')}(${provenList(args, `.${value}`)})`);
}

/** `x.length`. */
export function property(receiver: Js, value: JsProperty): Js {
  return make(`${provenAt(receiver, `.${value}`, ATOM)}.${listed(PROPERTIES, value, 'a property')}`);
}

/** `x[0]`: an element at a number written in the program. */
export function element(receiver: Js, index: number): Js {
  return make(`${provenAt(receiver, 'an index', ATOM)}[${assertNumericLiteral(index).toString()}]`);
}

/** `left op right`. */
export function op(left: Js, operator: JsOperator, right: Js): Js {
  listed(OPERATORS, operator, 'an operator');
  const level = LEVELS[operator];
  const read = (x: Js, min: number): string => {
    // `??` does not mix with `&&` and `||` without parentheses, on either side.
    const mixed = (operator === '??') !== (x.level === LEVELS['??']) && x.level <= LEVELS['&&'];
    const needed = mixed ? ATOM : min;
    return ANY_VALUE_OPERATORS.includes(operator) ? at(x, needed) : provenAt(x, operator, needed);
  };
  // Left-associative: an operand of the same level needs parentheses on the right only.
  return make(`${read(left, level)} ${operator} ${read(right, level + 1)}`, level);
}

/**
 * A unary `-` or `+` in front of an operand.
 *
 * The operand is parenthesised when it is a binary operation, and also when it
 * starts with the same sign: `- -1` written as `--1` is a decrement.
 */
export function sign(which: '-' | '+', operand: Js): Js {
  const text = provenAt(operand, which, UNARY);
  listed(SIGNS, which, 'a sign');
  const again = operand.level >= UNARY && text.startsWith(which);
  return make(again ? `${which}(${text})` : `${which}${text}`, UNARY);
}

export function not(operand: Js): Js {
  return make(`!${at(operand, UNARY)}`, UNARY);
}

/** `((c) ? (a) : (b))`. */
export function conditional(condition: Js, then: Js, otherwise: Js): Js {
  return make(`((${t(condition)}) ? (${t(then)}) : (${t(otherwise)}))`);
}

/** `[a, b]`. */
export function array(elements: readonly Js[]): Js {
  return make(`[${list(elements)}]`);
}

/** `[...x]`: a copy of a list. */
export function copyOf(x: Js): Js {
  return make(`[...${proven(x, 'a spread')}]`);
}

/** One key of an object literal. `__proto__` written bare would set the prototype. */
function objectKey(key: string, context: string): string {
  const safe = assertSafeIdentifier(key, context);
  return safe === '__proto__' ? `['__proto__']` : safe;
}

/** `({k: v})`. */
export function object(properties: ReadonlyArray<readonly [string, Js]>, context: string): Js {
  return make(`({${properties.map(([key, value]) => `${objectKey(key, context)}: ${t(value)}`).join(', ')}})`);
}

/** `["a", 0]`: the segments of a path, each a key or an index. */
export function pathArray(segments: ReadonlyArray<string | number>): Js {
  const emitted = segments.map(segment => {
    const safe = assertSafeDatapathSegment(segment);
    return typeof safe === 'string' ? jsString(safe) : safe.toString();
  });
  return make(`[${emitted.join(', ')}]`);
}

/** `(a, b) => body`. */
export function arrow(params: readonly string[], body: Js, context: string): Js {
  return make(`(${params.map(p => bindingName(p, context)).join(', ')}) => ${at(body, ARROW)}`, ARROW);
}

// ---------------------------------------------------------------------------
// Fixed shapes
// ---------------------------------------------------------------------------

/** `d.mapUnits(u => u * n)`: a duration, each unit scaled. */
export function scaleUnits(duration: Js, factor: Js): Js {
  return make(`${provenAt(duration, '.mapUnits', ATOM)}.mapUnits(u => u * ${provenAt(factor, '*', LEVELS['*'] + 1)})`);
}

/** `xs.reduce(fn, initial)`. The initial value is handed to `fn` as it is: it may be of any kind. */
export function reduceOf(items: Js, fn: Js, initial: Js): Js {
  return make(`${provenAt(items, '.reduce', ATOM)}.reduce(${t(fn)}, ${t(initial)})`);
}

/** The last element of a list, or null. */
export function lastOf(items: Js): Js {
  return make(`(a => a[a.length - 1] ?? null)(${proven(items, 'an index')})`);
}

/** `x => kFetch(x, path)`: what `sortBy` orders by, given a path. */
export function fetcher(path: Js, dig?: Js): Js {
  return make(`x => ${helperName('kFetch')}(x, ${t(path)}${dig === undefined ? '' : `, ${t(dig)}`})`, ARROW);
}
/** The dig that is not the default one: the ready-made one, or the one of the context. */
export function dig(mode: DigMode): Js {
  if (mode === 'attributes') return helper('kAttributes');
  if (mode === 'given') return make(`${helperName('kGiven')}($)`);
  throw new Error(`Unknown dig: ${String(mode)}`);
}

/** The helper `dig` names. */
export function digHelper(mode: DigMode): string {
  return mode === 'attributes' ? 'kAttributes' : 'kGiven';
}


/**
 * The fields a template finds in a string, as an object; every field null
 * when the string does not hold the separators in order.
 *
 * `kExtract` finds each separator at its first occurrence after the one
 * before, in one pass. It was a regular expression of lazy groups, which
 * tries every way of placing the separators before it answers no.
 */
export function matchFields(separators: readonly string[], fields: readonly string[], subject: Js): Js {
  const matched = fields.map((f, i) => `${objectKey(f, 'extract field')}: _m[${assertNumericLiteral(i).toString()}]`).join(', ');
  const unmatched = fields.map(f => `${objectKey(f, 'extract field')}: null`).join(', ');
  return make(
    `(function(s) { var _m = ${helperName('kExtract')}(s, [${separators.map(s => t(str(s))).join(', ')}]); ` +
    `return _m ? {${matched}} : {${unmatched}}; })(${t(subject)})`
  );
}

/** A condition that must hold, with what to say when it does not. */
export function assertion(condition: Js, message?: Js): Js {
  const said = message === undefined ? '"Assertion failed"' : t(message);
  return make(`(function() { if (!(${t(condition)})) throw new Error(${said}); return true; })()`);
}

/** A function that must fail when called. */
export function assertionOfFailure(fn: Js): Js {
  return make(
    `(function() { try { (${t(fn)})(); throw new Error("Expected error but none thrown"); } ` +
    `catch(e) { if (e.message === "Expected error but none thrown") throw e; return true; } })()`
  );
}

/** A failure, with its message. */
export function failure(message: Js): Js {
  return make(`(function() { throw new Error(${t(message)}); })()`);
}

/** `(() => { const a = 1; const b = 2; return body; })()`: a chain of `let`. */
export function letBlock(bindings: ReadonlyArray<readonly [string, Js]>, body: Js): Js {
  const declarations = bindings
    .map(([bound, value]) => `const ${bindingName(bound, 'let binding name')} = ${t(value)};`)
    .join(' ');
  return make(`(() => { ${declarations} return ${t(body)}; })()`);
}

/** Type definitions: each binds its parser, and the function that applies it. */
export function typedefBlock(definitions: ReadonlyArray<readonly [string, Js]>, body: Js): Js {
  const declarations = definitions.map(([defined, parser]) => {
    const safe = bindingName(defined, 'typedef name');
    return `const _p_${safe} = ${t(parser)}; const ${safe} = (v) => ${helperName('pRead')}(_p_${safe}, v);`;
  }).join(' ');
  return make(`(() => { ${declarations} return ${t(body)}; })()`);
}

/** A `guard` or `check`: each condition raises when it does not hold. */
export function guardBlock(
  guardType: 'guard' | 'check',
  constraints: ReadonlyArray<{ label?: string; condition: Js; message: string }>,
  body: Js
): Js {
  listed(['guard', 'check'] as const, guardType, 'a kind of guard');
  const checks = constraints.map(({ label, condition, message }) => {
    const labelled = label ? jsString(label) : 'null';
    return `if (!(${t(condition)})) ${helperName('pRaise')}(${jsString(guardType)}, ${labelled}, ${jsString(message)});`;
  }).join(' ');
  return make(`(() => { ${checks} return ${t(body)}; })()`);
}

// ---------------------------------------------------------------------------
// The way out
// ---------------------------------------------------------------------------

/** The same code, as a value whose kind is not known: see `proven` in `code.ts`. The walk says so. */
export function unproven(x: Js): Js {
  return kit.unproven(x);
}

/** The text of an expression, for a test or a tool that reads it. */
export function toText(js: Js): string {
  return t(js);
}

/**
 * A whole program: a function of the input, with the helpers it needs.
 *
 * The helpers are the prelude's, by name; `execute` calls the function with a
 * null input.
 */
export function program(helpers: readonly string[], body: Js, execute: boolean, limits: Limits = DEFAULT_LIMITS, context = false): string {
  const written = helpersFor(limits).js;
  const definitions = helpers.map(h => written[helperName(h)].replace(/\n\s*/g, ' ')).join(' ');
  const prefix = definitions ? `${definitions} ` : '';
  return `(function(_${context === true ? ', $' : ''}) { ${prefix}return ${t(body)}; })${execute ? '(null);' : ''}`;
}
