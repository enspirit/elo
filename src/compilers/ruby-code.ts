/**
 * The Ruby Elo can write.
 *
 * The Ruby compiler and its stdlib binding do not build text. They build
 * `Ruby` values, and the functions below are the only way to get one: each
 * writes one form of expression, from operands that are `Ruby` already and
 * from names taken in closed lists. A string from the program becomes a string
 * literal (`str`), a symbol or a name that was checked (`symbol`, `name`), or
 * a refusal.
 *
 * So what an emission may contain is decided in this file and nowhere else:
 *
 * * every string literal is written by `rubyString`, which escapes `#` — a
 *   double-quoted Ruby string interpolates `#{…}`, `#@x`, `#@@x` and `#$x`;
 * * a method is called by a name of `METHODS`: `send`, `eval`, `instance_eval`,
 *   `system` and `constantize` have no spelling;
 * * a constant is reached only as one of `GLOBALS` and `GLOBAL_FUNCTIONS`;
 * * a helper is called by a name the prelude defines;
 * * there is no regex literal: the pattern of `matchFields` is a string
 *   literal like any other, so it neither interpolates nor closes;
 * * every statement is one of a few fixed shapes.
 */

import type { DigMode } from '../stdlib';
import { ATOM, Code, codeKit, digitsOf } from './code';
import { RUBY_HELPERS, helpersFor } from '../runtime';
import { DEFAULT_LIMITS, Limits } from '../limits';
import { ownEntry } from '../lookup';
import { assertSafeDatapathSegment, assertSafeIdentifier, bindingName } from './_validate';

/** A Ruby expression this file wrote. */
export type Ruby = Code<'ruby'>;

const kit = codeKit('ruby', 'Ruby');
const { make, list, listed, proven, at, provenAt } = kit;
/** Every operand of a native call must be of a known kind. */
const provenList = (items: readonly Ruby[], what: string): string => items.map(x => proven(x, what)).join(', ');
const t = kit.text;

// ---------------------------------------------------------------------------
// The closed lists
// ---------------------------------------------------------------------------

/** The functions of a constant an emission may call. */
const GLOBAL_FUNCTIONS = [
  'Date.iso8601', 'DateTime.iso8601', 'DateTime.new', 'ActiveSupport::Duration.parse', 'ActiveSupport::Duration.seconds',
] as const;
export type RubyGlobalFunction = typeof GLOBAL_FUNCTIONS[number];

/** Every method an emission may call on a value. */
const METHODS = [
  // time
  'beginning_of_day', 'end_of_day', 'beginning_of_week', 'end_of_week', 'beginning_of_month', 'end_of_month',
  'beginning_of_quarter', 'end_of_quarter', 'beginning_of_year', 'end_of_year',
  'to_datetime', 'days', 'seconds', 'year', 'month', 'day', 'hour', 'minute',
  // numbers
  'fdiv', 'to_i', 'to_f', 'abs', 'round', 'floor', 'ceil',
  // lists
  'length', 'first', 'last', 'empty?', 'min', 'max', 'map', 'select', 'reduce', 'any?', 'all?', 'find',
  'reverse', 'flatten',
  // text
  'upcase', 'downcase', 'strip', 'lstrip', 'rstrip', 'start_with?', 'end_with?', 'to_s',
  // anything
  'nil?', 'merge',
] as const;
export type RubyMethod = typeof METHODS[number];

/** Every binary operator an emission may use. */
export const OPERATORS = ['+', '-', '*', '/', '%', '<', '>', '<=', '>=', '==', '!=', '&&', '||'] as const;
export type RubyOperator = typeof OPERATORS[number];

/**
 * The operators and methods that mean the same on a value of any kind: they
 * read truthiness or ask whether it is nil. Every other one is a method of
 * the value's class, so its receiver and operands must be of a known kind.
 */
const ANY_VALUE_OPERATORS: readonly RubyOperator[] = ['&&', '||'];
const ANY_VALUE_METHODS: readonly RubyMethod[] = ['nil?'];

/**
 * How tightly each operator binds, as Ruby reads it. `op` gives its result
 * this level and asks for its operands at it, so the parentheses of an operand
 * are written here and not by whoever calls.
 */
const LEVELS: Record<RubyOperator, number> = {
  '*': 12, '/': 12, '%': 12, '+': 11, '-': 11,
  '<': 8, '>': 8, '<=': 8, '>=': 8,
  '==': 7, '!=': 7,
  '&&': 6, '||': 5,
};
/** `a == b == c` is a syntax error: an equality takes no equality on either side. */
const NON_ASSOCIATIVE: readonly RubyOperator[] = ['==', '!='];
const NOT = 15;
/**
 * A negative number is one token: `-1.abs` is `(-1).abs`, where `!x.abs` is
 * `!(x.abs)`. It would not be under `**`, which is not an operator Elo writes.
 */
const NEGATIVE = ATOM - 1;

const KEYWORDS = ['nil', 'true', 'false'] as const;
export type RubyKeyword = typeof KEYWORDS[number];

/** The words an emission writes between single quotes: modes, the empty path. */
const WORDS = ['', 'closed', 'ignored', 'typed'] as const;
export type RubyWord = typeof WORDS[number];

/** A helper the prelude defines. */
function helperName(value: string): string {
  if (typeof value !== 'string' || ownEntry(RUBY_HELPERS, value) === undefined) {
    throw new Error(`${JSON.stringify(value)} is not a helper of the Ruby prelude`);
  }
  return value;
}

// ---------------------------------------------------------------------------
// Values
// ---------------------------------------------------------------------------

/** A number, from its digits. */
export function num(digits: string | number): Ruby {
  const text = digitsOf(digits, 'Ruby');
  return make(text, text.startsWith('-') ? NEGATIVE : ATOM);
}

export function keyword(value: RubyKeyword): Ruby {
  return make(listed(KEYWORDS, value, 'a keyword'));
}

/**
 * A double-quoted Ruby string for an arbitrary value. `#` is escaped: a
 * double-quoted string interpolates `#{…}`, and `#@x`, `#@@x`, `#$x` too.
 */
function rubyString(value: string): string {
  if (typeof value !== 'string') throw new Error(`Invalid string literal for Ruby: ${JSON.stringify(value)}`);
  const escaped = value
    .replace(/\\/g, '\\\\')
    .replace(/#/g, '\\#')
    .replace(/"/g, '\\"')
    .replace(/\n/g, '\\n')
    .replace(/\t/g, '\\t')
    .replace(/\r/g, '\\r');
  return `"${escaped}"`;
}

/** A string literal, whatever the string holds. */
export function str(value: string): Ruby {
  return make(rubyString(value));
}

/** One of the compiler's own words, between single quotes. */
export function word(value: RubyWord): Ruby {
  return make(`'${listed(WORDS, value, 'a word')}'`);
}

/** The kind of a value, as the operand check names it: `'Int'`. */
export function kind(value: string): Ruby {
  if (typeof value !== 'string' || !/^[A-Za-z]+$/.test(value)) {
    throw new Error(`Invalid kind for Ruby: ${JSON.stringify(value)}`);
  }
  return make(`'${value}'`);
}

/** `:key`: a key of the program, which is an identifier. */
export function symbol(value: string, context: string): Ruby {
  return make(`:${assertSafeIdentifier(value, context)}`);
}

/** A name the program binds, or the input `_`. */
export function name(value: string, context: string): Ruby {
  return make(bindingName(value, context));
}

/** The parser a type definition binds: `_p_Name`. */
export function parserName(value: string, context: string): Ruby {
  return make(`_p_${bindingName(value, context)}`);
}

/** A helper of the prelude, as a value: `method(:p_int)`. */
export function helper(value: string): Ruby {
  return make(`method(:${helperName(value)})`);
}

// ---------------------------------------------------------------------------
// Expressions
// ---------------------------------------------------------------------------

export function paren(x: Ruby): Ruby {
  return kit.paren(x);
}

/** `k_name(a, b)`. */
export function helperCall(value: string, ...args: Ruby[]): Ruby {
  return make(`${helperName(value)}(${list(args)})`);
}

/** The calendar the dates of Elo are counted in, which marks them: see `k_is_calendar` in the helpers. */
export function calendar(): Ruby {
  return make('Date::GREGORIAN');
}

/** `Date.iso8601(a)`. */
export function globalCall(value: RubyGlobalFunction, ...args: Ruby[]): Ruby {
  return make(`${listed(GLOBAL_FUNCTIONS, value, 'a function')}(${provenList(args, value)})`);
}

/** `x.method`, or `x.method(a, b)`. */
export function method(receiver: Ruby, value: RubyMethod, ...args: Ruby[]): Ruby {
  listed(METHODS, value, 'a method');
  const read = ANY_VALUE_METHODS.includes(value) ? t : (x: Ruby) => proven(x, `.${value}`);
  // A negative number is its own receiver in Ruby: `-1.abs` is `(-1).abs`.
  const called = `${receiver.level < NEGATIVE ? `(${read(receiver)})` : read(receiver)}.${value}`;
  return make(args.length === 0 ? called : `${called}(${args.map(read).join(', ')})`);
}

/**
 * `x.method(a, &k_proc(block))`: a method given a block. The block goes
 * through `k_proc`, which accepts a function only: `&` on a Symbol is a call
 * of the method of that name.
 */
export function methodWithBlock(receiver: Ruby, value: RubyMethod, block: Ruby, ...args: Ruby[]): Ruby {
  const before = args.length === 0 ? '' : `${list(args)}, `;
  return make(`${provenAt(receiver, `.${value}`, NEGATIVE)}.${listed(METHODS, value, 'a method')}(${before}&${helperName('k_proc')}(${t(block)}))`);
}

/** `left op right`. */
export function op(left: Ruby, operator: RubyOperator, right: Ruby): Ruby {
  listed(OPERATORS, operator, 'an operator');
  const level = LEVELS[operator];
  const read = (x: Ruby, min: number): string =>
    ANY_VALUE_OPERATORS.includes(operator) ? at(x, min) : provenAt(x, operator, min);
  // Left-associative: an operand of the same level needs parentheses on the right only.
  const leftMin = NON_ASSOCIATIVE.includes(operator) ? level + 1 : level;
  return make(`${read(left, leftMin)} ${operator} ${read(right, level + 1)}`, level);
}

export function not(operand: Ruby): Ruby {
  return make(`!${at(operand, NOT)}`, NOT);
}

/** `(a..b)`. */
export function range(from: Ruby, to: Ruby): Ruby {
  return make(`(${provenAt(from, 'a range', LEVELS['||'])}..${provenAt(to, 'a range', LEVELS['||'])})`);
}

/** `((c) ? (a) : (b))`. */
export function conditional(condition: Ruby, then: Ruby, otherwise: Ruby): Ruby {
  return make(`((${t(condition)}) ? (${t(then)}) : (${t(otherwise)}))`);
}

/** `[a, b]`. */
export function array(elements: readonly Ruby[]): Ruby {
  return make(`[${list(elements)}]`);
}

/** `{k: v}`. */
export function hash(properties: ReadonlyArray<readonly [string, Ruby]>, context: string): Ruby {
  return make(`{${properties.map(([key, value]) => `${assertSafeIdentifier(key, context)}: ${t(value)}`).join(', ')}}`);
}

/** `[:a, 0]`: the segments of a path, each a key or an index. */
export function pathArray(segments: ReadonlyArray<string | number>): Ruby {
  const emitted = segments.map(segment => {
    const safe = assertSafeDatapathSegment(segment);
    return typeof safe === 'string' ? `:${safe}` : safe.toString();
  });
  return make(`[${emitted.join(', ')}]`);
}

/** `->(a, b) { body }`. */
export function lambda(params: readonly string[], body: Ruby, context: string): Ruby {
  return make(`->(${params.map(p => bindingName(p, context)).join(', ')}) { ${t(body)} }`);
}

// ---------------------------------------------------------------------------
// Fixed shapes
// ---------------------------------------------------------------------------

/** A field of a record, and nil of anything else; what the dig of the host answers, under one. */
export function memberRead(object: Ruby, key: string, context: string, dig?: Ruby): Ruby {
  if (dig !== undefined) return make(`${helperName('k_dig')}(${t(object)}, :${assertSafeIdentifier(key, context)}, ${t(dig)})`);
  return make(`${helperName('k_field')}(${t(object)}, :${assertSafeIdentifier(key, context)})`);
}

/** An element of a list known to be one, or nil. */
export function elementOfList(items: Ruby, index: Ruby): Ruby {
  return make(`(->(a, i) { i >= 0 && i < a.length ? a[i] : nil }).call(${proven(items, 'an index')}, ${proven(index, 'an index')})`);
}

/** An element of a value that may not be a list, or nil. */
export function elementOfAny(items: Ruby, index: Ruby): Ruby {
  return make(
    `(->(a, i) { a.is_a?(Array) && Integer === i && i >= 0 && i < a.length ? a[i] : nil }).call(${t(items)}, ${t(index)})`
  );
}

/** `->(e) { k_fetch(e, path) }`: what `sortBy` orders by, given a path. */
export function fetcher(path: Ruby, dig?: Ruby): Ruby {
  return make(`->(e) { ${helperName('k_fetch')}(e, ${t(path)}${dig === undefined ? '' : `, ${t(dig)}`}) }`);
}
/** The dig that is not the default one: the ready-made one, or the one of the context. */
export function dig(mode: DigMode): Ruby {
  if (mode === 'attributes') return helper('k_attributes');
  if (mode === 'given') return make(`${helperName('k_given')}(_ctx)`);
  throw new Error(`Unknown dig: ${String(mode)}`);
}

/** The helper `dig` names. */
export function digHelper(mode: DigMode): string {
  return mode === 'attributes' ? 'k_attributes' : 'k_given';
}


/** The first alternative that is not nil, the last one otherwise. */
export function firstPresent(alternatives: readonly Ruby[]): Ruby {
  if (alternatives.length === 0) throw new Error('An alternative needs at least one branch');
  const parts = alternatives.slice(0, -1).map(code => `v = ${t(code)}; return v unless v.nil?`);
  parts.push(t(alternatives[alternatives.length - 1]));
  return make(`->() { ${parts.join('; ')} }.call`);
}

/**
 * The fields a template finds in a string, as a hash; every field nil when
 * the string does not hold the separators in order. `k_extract` finds each
 * separator at its first occurrence after the one before, in one pass.
 */
export function matchFields(separators: readonly string[], fields: readonly string[], subject: Ruby): Ruby {
  const matched = fields.map((f, i) => `${assertSafeIdentifier(f, 'extract field')}: _m[${Number(i).toString()}]`).join(', ');
  const unmatched = fields.map(f => `${assertSafeIdentifier(f, 'extract field')}: nil`).join(', ');
  return make(
    `(->(s) { _m = ${helperName('k_extract')}(s, [${separators.map(rubyString).join(', ')}]); ` +
    `_m ? {${matched}} : {${unmatched}} }).call(${t(subject)})`
  );
}

/** A condition that must hold, with what to say when it does not. */
export function assertion(condition: Ruby, message?: Ruby): Ruby {
  const said = message === undefined ? '"Assertion failed"' : t(message);
  return make(`(raise ${said} unless ${t(condition)}; true)`);
}

/** A function that must fail when called. */
export function assertionOfFailure(fn: Ruby): Ruby {
  return make(
    `(begin; (${t(fn)}).call; raise "Expected error but none thrown"; ` +
    `rescue => e; raise e if e.message == "Expected error but none thrown"; true; end)`
  );
}

/**
 * A failure, with its message. In parentheses: `k_result(raise x, 'UTC')` gives
 * both to `raise`.
 */
export function failure(message: Ruby): Ruby {
  return make(`(raise ${t(message)})`);
}

/** `(a = 1; b = 2; body)`: a chain of `let`. */
export function letBlock(bindings: ReadonlyArray<readonly [string, Ruby]>, body: Ruby): Ruby {
  const assignments = bindings
    .map(([bound, value]) => `${bindingName(bound, 'let binding name')} = ${t(value)}`)
    .join('; ');
  return make(`(${assignments}; ${t(body)})`);
}

/** Type definitions: each binds its parser, and the function that applies it. */
export function typedefBlock(definitions: ReadonlyArray<readonly [string, Ruby]>, body: Ruby): Ruby {
  const declarations = definitions.map(([defined, parser]) => {
    const safe = bindingName(defined, 'typedef name');
    return `_p_${safe} = ${t(parser)}; ${safe} = ->(v) { ${helperName('p_read')}(_p_${safe}, v) }`;
  }).join('; ');
  return make(`(${declarations}; ${t(body)})`);
}

/** A `guard` or `check`: each condition raises when it does not hold. */
export function guardBlock(
  guardType: 'guard' | 'check',
  constraints: ReadonlyArray<{ label?: string; condition: Ruby; message: string }>,
  body: Ruby
): Ruby {
  listed(['guard', 'check'] as const, guardType, 'a kind of guard');
  const checks = constraints.map(({ label, condition, message }) => {
    const labelled = label ? rubyString(label) : 'nil';
    return `${helperName('p_raise')}('${guardType}', ${labelled}, ${rubyString(message)}) unless ${t(condition)}`;
  }).join('; ');
  return make(`(${checks}; ${t(body)})`);
}

// ---------------------------------------------------------------------------
// The way out
// ---------------------------------------------------------------------------

/** The same code, as a value whose kind is not known: see `proven` in `code.ts`. The walk says so. */
export function unproven(x: Ruby): Ruby {
  return kit.unproven(x);
}

/** The text of an expression, for a test or a tool that reads it. */
export function toText(ruby: Ruby): string {
  return t(ruby);
}

/**
 * A whole program: a lambda of the input, with the helpers it needs.
 *
 * The helpers are the prelude's, by name; `execute` calls the lambda with a
 * nil input.
 *
 * A `def` defines a method on whoever runs it, so the helpers are defined on an
 * object made for the program, once, when the host evaluates the code: the
 * limits of this compile are written in them, and another program has others.
 */
export function program(helpers: readonly string[], body: Ruby, execute: boolean, limits: Limits = DEFAULT_LIMITS, context = false): string {
  const written = helpersFor(limits).ruby;
  const definitions = helpers
    .map(h => `${written[helperName(h)].replace(/\n\s*/g, '; ').replace(/; end/, ' end')}; `)
    .join('');
  const lambda = `->(_${context === true ? ', _ctx = nil' : ''}) { ${t(body)} }`;
  const code = definitions ? `Object.new.instance_eval { ${definitions}${lambda} }` : lambda;
  return `${code}${execute ? '.call(nil);' : ''}`;
}
