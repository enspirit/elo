import { DATE, DATETIME, DECIMAL, DURATION, OFFSET, SPACES, WHOLE } from './grammars';
import { DEFAULT_LIMITS, Limits } from './limits';
/**
 * Elo runtime helpers for JavaScript execution.
 *
 * These helper function snippets are embedded directly in compiled output
 * when needed, wrapped in an IIFE for encapsulation.
 */

/**
 * Individual JavaScript helper function snippets.
 * Each helper is a standalone function that can be included in the output.
 * Used for dynamically-typed operations where types aren't known at compile time.
 */
/**
 * The limits of the compiled code, which the helpers below carry as numbers.
 *
 * `maxStringLength` bounds what one operation may build: a string repeated or
 * padded, the text `replaceAll` and `join` answer, the list a `patch` grows,
 * the bits of an exponentiation. `maxValueSize` bounds the values one operation
 * reads when it walks a value to its leaves (`kWalk`). `maxSearchCost` bounds one search in a text
 * (`contains`, `indexOf`, `split`, `replace`, `replaceAll`): the characters of
 * the text times those of what is looked for, which is what the host's search
 * costs on a chosen pattern, inside one native call that neither
 * `worker.terminate()` nor PostgreSQL's `statement_timeout` interrupts.
 *
 * All are limits of the compile (`src/limits.ts`), written into the helpers
 * of that compile: `helpersFor(limits)`. The tables exported under their old
 * names are the ones of the default limits, and say which helpers exist.
 */
export const DEFAULT_MAX_STRING_LENGTH = DEFAULT_LIMITS.maxStringLength;
export const MAX_STRING_LENGTH: number = DEFAULT_LIMITS.maxStringLength;
export const MAX_SEARCH_COST: number = DEFAULT_LIMITS.maxSearchCost;

/** The helpers of the three targets that embed them, for one pair of limits. */
export interface Helpers {
  js: Record<string, string>;
  ruby: Record<string, string>;
  python: Record<string, string>;
}

const HELPERS = new Map<string, Helpers>();

/** The helpers with the limits of a compile written in them. Made once per pair of limits. */
export function helpersFor(limits: Pick<Limits, 'maxStringLength' | 'maxSearchCost' | 'maxValueSize' | 'maxValueDepth' | 'maxAnswerLength' | 'maxRunDepth'> = DEFAULT_LIMITS): Helpers {
  const key = `${limits.maxStringLength}/${limits.maxSearchCost}/${limits.maxValueSize}/${limits.maxValueDepth}/${limits.maxAnswerLength}/${limits.maxRunDepth}`;
  let helpers = HELPERS.get(key);
  if (helpers === undefined) {
    const refused = `Text search limit (${limits.maxSearchCost}) exceeded: the text and what is looked for are too long together; raise the limit maxSearchCost of the compiler to allow longer ones`;
    const walked = `Value size limit (${limits.maxValueSize}) exceeded: one operation reads no more values than that, and a value built from shared parts counts as it is written out; raise the limit maxValueSize of the compiler to allow larger values`;
    const deep = `Value depth limit (${limits.maxValueDepth}) exceeded: no more values than that may stand one inside another in a value an operation walks or the program answers; raise the limit maxValueDepth of the compiler to allow deeper values`;
    const long = `Answer length limit (${limits.maxAnswerLength}) exceeded: the strings and the keys of the answer of a program have no more characters than that together, each counted where it stands; raise the limit maxAnswerLength of the compiler to allow a longer answer`;
    const running = `Run depth limit (${limits.maxRunDepth}) exceeded: no more functions of a program than that may be running one inside another; raise the limit maxRunDepth of the compiler to allow deeper calls`;
    const given = [limits.maxStringLength, limits.maxSearchCost, refused, limits.maxValueSize, walked, limits.maxValueDepth, deep, limits.maxAnswerLength, long, limits.maxRunDepth, running] as const;
    helpers = { js: jsHelpers(...given), ruby: rubyHelpers(...given), python: pyHelpers(...given) };
    HELPERS.set(key, helpers);
  }
  return helpers;
}

/**
 * The error compiled JavaScript raises when a value is refused.
 *
 * `message` is for a human, and nothing promises its wording: a diagnostic
 * worth rewording would otherwise be a breaking change for every host that
 * read a category out of it. The other fields are the host's, and say what the
 * message says in prose.
 */
export interface EloFailure extends Error {
  /** Which construct refused the value. */
  kind:
    /** A value arrived and did not fit the type. */
    | 'schema'
    /** No value arrived at all — an attribute that is not there. */
    | 'missing'
    /** A subtype constraint did not hold. */
    | 'constraint'
    /** A `guard` did not hold. */
    | 'guard'
    /** A `check` did not hold. */
    | 'check';
  /** Where in the input, as a dotted path. Set for `schema` and `missing`. */
  path?: string;
  /** The name the constraint, guard or check was written under, if it had one. */
  label?: string;
}

const STACK_REFUSED = 'The functions of this program run deeper one inside another than the stack of the host has room for: ' +
  'nest them less, or give the host a larger one';
const jsHelpers = (MAX_STRING_LENGTH: number, MAX_SEARCH_COST: number, SEARCH_REFUSED: string, MAX_VALUE_SIZE: number, WALK_REFUSED: string, MAX_VALUE_DEPTH: number, DEPTH_REFUSED: string, MAX_ANSWER_LENGTH: number, ANSWER_REFUSED: string, MAX_RUN_DEPTH: number, RUN_REFUSED: string): Record<string, string> => ({
  kSegment: `function kSegment(seg) {
  if (typeof seg !== 'string' && !(Number.isInteger(seg) && seg >= 0)) pRaise('schema', null, 'expected a field name or an index in a path, got ' + kTypeOf(seg));
}`,
  kInterval: `function kInterval(v) {
  if (kIsInterval(v)) return v;
  kArg(v, 'Tuple');
  return kSpan(kArg(kMember(v, 'start'), 'DateTime'), kArg(kMember(v, 'end'), 'DateTime'));
}`,
  /* An interval from its bounds, which are in order: PostgreSQL has no other,
     and the library's answer to one is an invalid object that fails later. */
  kSpan: `function kSpan(s, e) {
  if (s > e) pRaise('schema', null, 'an interval cannot end before it starts');
  return Interval.fromDateTimes(s, e);
}`,
  /* A function replacement: a string one would read $& and $' as patterns. */
  kReplace: `function kReplace(s, a, b) {
  kSearch(s, a);
  const at = s.indexOf(a);
  if (at < 0) return s;
  kBounded(s.length - a.length + b.length);
  return s.slice(0, at) + b + s.slice(at + a.length);
}`,
  /* Two strings, or two lists, as one: what \`+\` and concat build. The size
     is known before anything of that size exists, as for every operation
     that builds. */
  kCat: `function kCat(l, r) {
  kBounded(l.length + r.length);
  return typeof l === 'string' ? l + r : l.concat(r);
}`,
  kFlat: `function kFlat(a) {
  let n = 0;
  for (const x of a) n += Array.isArray(x) ? x.length : 1;
  kBounded(n);
  return a.flat();
}`,
  /* Called before every search in a text: see MAX_SEARCH_COST. */
  kSearch: `function kSearch(s, x) { if ((s.length - x.length) * x.length > ${MAX_SEARCH_COST}) throw new Error("${SEARCH_REFUSED}"); }`,
  kIndexOf: `function kIndexOf(s, x) {
  kSearch(s, x);
  const i = s.indexOf(x);
  return i === -1 ? null : kCount(s.slice(0, i));
}`,
  /* A text is counted in characters (code points), as on every other target.
     JavaScript counts UTF-16 units, two for an emoji: kCount is the length of a
     text, and kUnit is where its character n starts. Without a surrogate the
     two counts are one, which is the fast path. */
  kCount: `function kCount(s) {
  if (!/[\\ud800-\\udfff]/.test(s)) return s.length;
  let n = 0;
  for (const c of s) n += 1;
  return n;
}`,
  kUnit: `function kUnit(s, n) {
  if (!/[\\ud800-\\udfff]/.test(s)) return Math.min(n, s.length);
  let at = 0;
  for (const c of s) {
    if (n <= 0) return at;
    n -= 1;
    at += c.length;
  }
  return at;
}`,
  /* A bound below zero counts from the end. */
  kSlice: `function kSlice(s, a, b) {
  const n = a < 0 || b < 0 ? kCount(s) : 0;
  return s.slice(kUnit(s, a < 0 ? Math.max(0, n + a) : a), kUnit(s, b < 0 ? Math.max(0, n + b) : b));
}`,
  kReplaceAll: `function kReplaceAll(s, a, b) {
  kSearch(s, a);
  const n = a === '' ? kCount(s) + 1 : s.split(a).length - 1;
  kBounded(s.length + n * (b.length - a.length));
  return a === '' ? b + [...s].map(c => c + b).join('') : s.replaceAll(a, () => b);
}`,
  kBounded: `function kBounded(n) { if (n > ${MAX_STRING_LENGTH}) throw new Error("String length limit (${MAX_STRING_LENGTH}) exceeded; raise the limit maxStringLength of the compiler to allow larger strings"); }`,
  kJoin: `function kJoin(a, sep) {
  const parts = a.map(x => x === null || x === undefined ? '' : kToString(kArg(x, 'String', 'Int', 'Float', 'Bool')));
  kBounded(parts.reduce((n, x) => n + x.length, sep.length * Math.max(0, a.length - 1)));
  return parts.join(sep);
}`,
  kContains: `function kContains(s, x) {
  if (Array.isArray(s)) { const w = [0, 0]; return s.some(y => kEq(y, x, w)); }
  kSearch(s, kArg(x, 'String'));
  return s.includes(x);
}`,
  kAvg: `function kAvg(a) { return a.length === 0 ? null : kDiv(kSum(a, 0), a.length); }`,
  /* Texts, or lists, are put together once: one by one, each is copied again
     for every one after it. */
  kSum: `function kSum(a, init) {
  const all = [init].concat(a);
  if (all.every(x => typeof x === 'string')) { kBounded(all.reduce((n, x) => n + x.length, 0)); return all.join(''); }
  if (all.every(x => Array.isArray(x))) { kBounded(all.reduce((n, x) => n + x.length, 0)); return all.flat(); }
  return a.reduce((x, y) => kAdd(x, y), init);
}`,
  kMax: `function kMax(a) { return a.length === 0 ? null : a.reduce((x, y) => kMax2(x, y)); }`,
  kMin: `function kMin(a) { return a.length === 0 ? null : a.reduce((x, y) => kMin2(x, y)); }`,
  kSortBy: `function kSortBy(a, f) { return a.map(x => [f(x), x]).sort((x, y) => kCmp(x[0], y[0])).map(x => x[1]); }`,
  kSort: `function kSort(a) { return [...a].sort(kCmp); }`,
  kCmp: `function kCmp(l, r) { return kLt(l, r) ? -1 : kLt(r, l) ? 1 : 0; }`,
  kNoOperator: `function kNoOperator(op, l, r) { pRaise('schema', null, kTypeOf(l) + ' ' + op + ' ' + kTypeOf(r) + ' is not an Elo operation'); }`,
  kRefuse: `function kRefuse(expected, v) { pRaise('schema', null, 'expected ' + expected + ', got ' + kTypeOf(v)); }`,
  /* A Date and a Datetime are calendar dates: no timezone, and no instant.
     Luxon has no such value, so one is carried as a DateTime in UTC which its
     output calendar marks as one of Elo's: a DateTime in UTC the host hands in
     is an instant, and Datetime(...) converts that and not this. */
  kIsCalendar: `function kIsCalendar(v) { return v.zoneName === 'UTC' && v.outputCalendar === 'gregory'; }`,
  /* The calendar date a DateTime reads as in its own timezone. */
  kWall: `function kWall(v) { return v.setZone('utc', { keepLocalTime: true }).reconfigure({ outputCalendar: 'gregory' }); }`,
  /* The calendar date an instant is in the timezone of the program: 'local' is
     the one of the host, which Luxon lets a host set as its default. */
  kIn: `function kIn(v, tz) { return kWall(v.setZone(tz === 'local' ? 'default' : tz)); }`,
  /* The clock, in the timezone of the program. */
  kNow: `function kNow(tz) { return kIn(DateTime.now(), tz); }`,
  kToday: `function kToday(tz) { return kNow(tz).startOf('day'); }`,
  /* Asked of every operand, where its kind is checked. A date of the host that
     nothing coerced and that has another offset than UTC is refused: which day
     and hour it is depends on a timezone, and only a coercion says it is the
     one of the program. */
  kCalendar: `function kCalendar(v) {
  if (v === null || typeof v !== 'object' || !kIsDateTime(v) || kIsCalendar(v)) return v;
  if (v.offset !== 0) pRaise('schema', null, 'expected a date without a timezone, got one at ' + v.toFormat('ZZ') + ': read it with Datetime(...), Date(...) or a schema');
  return kWall(v);
}`,
  /* What Date(...), Datetime(...) and a field declared so take from the host
     besides a text, converted to the timezone of the program: a Luxon
     DateTime, and a Date of JavaScript, which is that instant. Only there: a
     Date that no selector and no declared type read stays the record without
     fields it is to Elo, so that a host says which of its objects are dates. A
     Date is known by a method of its class that only a Date answers, which
     data cannot carry. */
  kHost: `function kHost(v, tz) {
  if (v === null || typeof v !== 'object' || Array.isArray(v)) return v;
  if (kIsDateTime(v)) return kIsCalendar(v) ? v : kIn(v, tz);
  let ms;
  try { ms = Date.prototype.getTime.call(v); } catch (e) { return v; }
  return ms === ms ? kIn(DateTime.fromMillis(ms), tz) : v;
}`,
  /* A text that names no offset is a calendar date already. One that names an
     offset is converted, as a date of the host is. */
  kReadDatetime: `function kReadDatetime(v, tz) {
  if (typeof v !== 'string' || !kIsoDatetime(v)) return kHost(v, tz);
  const d = DateTime.fromISO(v, { zone: 'utc' });
  return !d.isValid ? null : /${OFFSET}$/.test(v) ? kHost(d, tz) : kWall(d);
}`,
  kIsYear: `function kIsYear(v) { return kIsDateTime(v) && v.year >= 1 && v.year <= 9999; }`,
  kArg: `function kArg(v, ...kinds) {
  v = kCalendar(v);
  const k = kTypeOf(v);
  if (!kinds.includes(k)) kRefuse(kinds.join(' or '), v);
  return v;
}`,
  kIsInterval: `function kIsInterval(v) { return kFlagged(v, 'isLuxonInterval') && kInherits(v, 'toDuration'); }`,
  kIsDuration: `function kIsDuration(v) { return kFlagged(v, 'isLuxonDuration') && kInherits(v, 'toMillis'); }`,
  /* Luxon recognises its values by a flag, which plain data can carry too. A
     method of the class cannot come from data: data has it as its own, if at
     all. Asked of the value and not of the library, so that a program without
     temporal values still runs where luxon is not loaded. */
  kFlagged: `function kFlagged(v, flag) { return v !== null && typeof v === 'object' && v[flag] === true; }`,
  kInherits: `function kInherits(v, method) { return typeof v[method] === 'function' && !Object.prototype.hasOwnProperty.call(v, method); }`,
  kIsDateTime: `function kIsDateTime(v) { return kFlagged(v, 'isLuxonDateTime') && kInherits(v, 'toMillis'); }`,
  kRepeat: `function kRepeat(s, n) {
  if (n <= 0) return "";
  if (s.length * n > ${MAX_STRING_LENGTH}) throw new Error("String length limit (${MAX_STRING_LENGTH}) exceeded; raise the limit maxStringLength of the compiler to allow larger strings");
  return s.repeat(n);
}`,
  kPad: `function kPad(s, n, p, atStart) {
  if (n > ${MAX_STRING_LENGTH}) throw new Error("String length limit (${MAX_STRING_LENGTH}) exceeded; raise the limit maxStringLength of the compiler to allow larger strings");
  const missing = n - kCount(s);
  if (missing <= 0 || p === '') return s;
  const fill = kSubstring(p.repeat(Math.ceil(missing / kCount(p))), 0, missing);
  return atStart ? fill + s : s + fill;
}`,
  kAdd: `function kAdd(l, r) {
  if (typeof l === 'number' && typeof r === 'number') return l + r;
  l = kCalendar(l); r = kCalendar(r);
  if ((typeof l === 'string' && typeof r === 'string') || (Array.isArray(l) && Array.isArray(r))) return kCat(l, r);
  if (kIsDateTime(l) && kIsDuration(r)) return kOnCalendar(l.plus(r));
  if (kIsDuration(l) && kIsDateTime(r)) return kOnCalendar(r.plus(l));
  if (kIsDuration(l) && kIsDuration(r)) return l.plus(r);
  return kNoOperator('+', l, r);
}`,
  kSub: `function kSub(l, r) {
  if (typeof l === 'number' && typeof r === 'number') return l - r;
  l = kCalendar(l); r = kCalendar(r);
  if (kIsDateTime(l) && kIsDuration(r)) return kOnCalendar(l.minus(r));
  if (kIsDateTime(l) && kIsDateTime(r)) return Duration.fromMillis(l.toMillis() - r.toMillis());
  if (kIsDuration(l) && kIsDuration(r)) return l.minus(r);
  return kNoOperator('-', l, r);
}`,
  // Applying a value that is not a function is a typed failure, not a host TypeError.
  // An absent value is not ordered: JavaScript would read null as 0 here, where
  // Ruby and Python stop. The untyped comparisons go through these.
  // length counts a text or a list. Anything else is a host object with a length of
  // its own, which Elo does not read.
  kLength: `function kLength(x) { return typeof kArg(x, 'String', 'List') === 'string' ? kCount(x) : x.length; }`,
  kOrdered: `function kOrdered(l, r) {
  if (typeof l === typeof r && (typeof l === 'number' || typeof l === 'string')) return;
  if (kIsDateTime(l) && kIsDateTime(r)) return;
  if (kIsDuration(l) && kIsDuration(r)) return;
  pRaise('schema', null, 'expected two comparable values, got ' + kTypeOf(l) + ' and ' + kTypeOf(r));
}`,
  kLt: `function kLt(l, r) { l = kCalendar(l); r = kCalendar(r); kOrdered(l, r); return l < r; }`,
  kGt: `function kGt(l, r) { l = kCalendar(l); r = kCalendar(r); kOrdered(l, r); return l > r; }`,
  kLte: `function kLte(l, r) { l = kCalendar(l); r = kCalendar(r); kOrdered(l, r); return l <= r; }`,
  kGte: `function kGte(l, r) { l = kCalendar(l); r = kCalendar(r); kOrdered(l, r); return l >= r; }`,
  kApply: `function kApply(f, ...args) {
  if (typeof f !== 'function') pRaise('schema', null, 'expected Function, got ' + (f === null ? 'Null' : typeof f));
  const before = kEnter();
  try { return f(...args); } finally { kEnter.running = before; }
}`,
  /* A function of the program starts, and is counted until it answers or
     fails: the caller puts back the count it is answered. It takes nothing
     off, so that a host that interrupts a program anywhere (a timeout on Ruby
     or Python) leaves no count behind once the outermost one is done. The count is of one run: the helpers are made again for each. */
  kEnter: `function kEnter() {
  const before = kEnter.running || 0;
  if (before >= ${MAX_RUN_DEPTH}) throw new Error("${RUN_REFUSED}");
  kEnter.running = before + 1;
  return before;
}`,
  /* A function handed to a list function by a name, which may be one the
     program was given and hold any number of others: each call is counted. One
     written in place runs what is written in it, and is not. */
  kRun: `function kRun(f) {
  kFn(f);
  return (...args) => kApply(f, ...args);
}`,
  // A list function's block must be a function: anything else is a typed failure.
  kFn: `function kFn(f) {
  if (typeof f !== 'function') pRaise('schema', null, 'expected Function, got ' + (f === null ? 'Null' : typeof f));
  return f;
}`,
  kMul: `function kMul(l, r) {
  if (typeof l === 'number' && typeof r === 'number') return l * r;
  if (Array.isArray(l) || Array.isArray(r)) return kNoOperator('*', l, r);
  if (typeof l === 'string' && Number.isInteger(r)) return kRepeat(l, r);
  if (typeof r === 'string' && Number.isInteger(l)) return kRepeat(r, l);
  if (kIsDuration(l) && typeof r === 'number') { const ms = kFinite(l.toMillis() * r); return Number.isInteger(r) ? l.mapUnits(u => u * r) : Duration.fromMillis(ms); }
  if (kIsDuration(r) && typeof l === 'number') return kMul(r, l);
  return kNoOperator('*', l, r);
}`,
  kDiv: `function kDiv(l, r) {
  if (typeof r === 'number' && (typeof l === 'number' || kIsDuration(l)) && r === 0) pRaise('schema', null, 'division by zero');
  if (typeof r === 'number' && typeof l === 'number') return l / r;
  if (typeof r === 'number' && kIsDuration(l)) return Duration.fromMillis(kFinite(l.toMillis() / r));
  return kNoOperator('/', l, r);
}`,
  kMin2: `function kMin2(a, b) { return kLt(b, a) ? b : a; }`,
  kMax2: `function kMax2(a, b) { return kLt(a, b) ? b : a; }`,
  /* at() is array indexing by an integer. The typed at(List, Int) binding
     indexes an array directly; this is the fallback for operands whose types
     are not statically known (a lambda parameter is `any`). A bare a[k] there
     would let a string key such as 'constructor' walk the prototype chain to
     the Function constructor — a sandbox escape. Indexing only a real array,
     by an integer, in range, and null otherwise is exactly what at() means. */
  kAt: `function kAt(a, i) {
  if (!Array.isArray(a)) return null;
  if (typeof i !== 'number' || !Number.isInteger(i) || i < 0 || i >= a.length) return null;
  return a[i] ?? null;
}`,
  kRound: `function kRound(x) { kFinite(x); return x < 0 ? -Math.round(-x) : Math.round(x); }`,
  /* A number whose digits all stay is itself: 10^n leaves the floats long
     before n does, and Infinity / Infinity is no number. */
  kRoundTo: `function kRoundTo(x, n) {
  const f = Math.pow(10, n);
  if (!Number.isFinite(x * f)) return x;
  return f === 0 ? 0 : kRound(x * f) / f;
}`,
  /* What Infinity and NaN have no answer for: a whole number, a length of time. */
  kFinite: `function kFinite(x) {
  if (!Number.isFinite(x)) pRaise('schema', null, 'expected a finite number, got ' + x);
  return x;
}`,
  /* A date is of the years a date is written in, 1 to 9999. Past them each
     host had its own answer: an invalid date that compares as false, a year
     of eleven digits, an error of its own. */
  kOnCalendar: `function kOnCalendar(d) {
  if (!(d.year >= 1 && d.year <= 9999)) pRaise('schema', null, 'a date is of the years 1 to 9999');
  return d;
}`,
  /* Reversing a string and reversing a list are different operations in
     JavaScript, so an unknown type has to be looked at. Ruby's `.reverse` and
     Python's `[::-1]` cover both and need no helper. */
  kSubstring: `function kSubstring(s, start, length) {
  const from = Math.max(0, start);
  return s.slice(kUnit(s, from), kUnit(s, Math.max(from, start + length)));
}`,
  kReverse: `function kReverse(x) { return Array.isArray(x) ? [...x].reverse() : [...x].reverse().join(''); }`,
  /* Elo's `%` is floored: the result takes the sign of the divisor, as it does
     in Ruby and Python. JavaScript's `%` is truncated like C's, so `-7 % 3` is
     -1 there where Elo says 2. */
  // Elo's `%` is floored and numeric. A String operand would otherwise reach a
  // native overload — in Ruby and Python `str % x` is sprintf — so the dynamic
  // path, where operands are not statically typed, must reject a non-number
  // rather than diverge (JS returned NaN) or format.
  //
  // The flooring is Ruby's and Python's own: take the truncated remainder and,
  // when its sign differs from the divisor's, add the divisor once. Adding the
  // divisor and taking `% r` again rounds twice, which loses a remainder that is
  // tiny next to the divisor (`-1e-20 % -1` came out -0). A zero remainder takes
  // the divisor's sign, as Python's does. One division instead of two.
  // 32-bit operations. `>>> 0` is ToUint32, exact modulo 2^32 for any finite
  // number, and Math.imul multiplies modulo 2^32, so results match the exact
  // integer arithmetic of the other targets.
  kU32: `function kU32(a) { return kArg(a, 'Int') >>> 0; }`,
  kXor32: `function kXor32(a, b) { return (kU32(a) ^ kU32(b)) >>> 0; }`,
  kAnd32: `function kAnd32(a, b) { return (kU32(a) & kU32(b)) >>> 0; }`,
  kOr32: `function kOr32(a, b) { return (kU32(a) | kU32(b)) >>> 0; }`,
  kShl32: `function kShl32(a, n) { return (kU32(a) << (kU32(n) & 31)) >>> 0; }`,
  kShr32: `function kShr32(a, n) { return kU32(a) >>> (kU32(n) & 31); }`,
  kMul32: `function kMul32(a, b) { return Math.imul(kU32(a), kU32(b)) >>> 0; }`,
  // A code point is a scalar value: not negative, not past the last plane, and
  // not half of a surrogate pair, which Ruby cannot hold in a string.
  kChr: `function kChr(n) {
  kArg(n, 'Int');
  if (n < 0 || n > 0x10FFFF || (n >= 0xD800 && n <= 0xDFFF)) pRaise('schema', null, 'expected a code point, got ' + n);
  return String.fromCodePoint(n);
}`,
  kMod: `function kMod(l, r) { if (typeof l !== 'number' || typeof r !== 'number') return kNoOperator('%', l, r); if (r === 0) pRaise('schema', null, 'division by zero'); const m = l % r; if (m === 0) return r < 0 ? -0 : 0; return (m < 0) !== (r < 0) ? m + r : m; }`,
  // An integer power builds an exact bignum on Ruby and Python, so a one-token
  // literal (2 ^ 1e9) allocates gigabytes there; JavaScript's float Math.pow
  // does not, but must refuse the same expression so the targets agree. The
  // result's bit length is about r*log2(|l|); cap it by the same knob as the
  // string and array bounds.
  kPow: `function kPow(l, r) {
  if (typeof l !== 'number' || typeof r !== 'number') return kNoOperator('^', l, r);
  if (Number.isInteger(l) && Number.isInteger(r) && r > 1 && Math.abs(l) > 1 && r * Math.log2(Math.abs(l)) > ${MAX_STRING_LENGTH}) throw new Error("Exponentiation result exceeds the size limit (${MAX_STRING_LENGTH} bits); raise the limit maxStringLength of the compiler to allow larger results");
  if (l < 0 && Number.isFinite(l) && Number.isFinite(r) && !Number.isInteger(r)) pRaise('schema', null, 'a negative number has no fractional power');
  if (l === 0 && r < 0) pRaise('schema', null, 'division by zero');
  return Math.pow(l, r);
}`,
  // Math.sqrt is correctly rounded (IEEE 754), as on the other targets, but
  // answers NaN for a negative number where they raise.
  kSqrt: `function kSqrt(x) { if (kArg(x, 'Int', 'Float') < 0) pRaise('schema', null, 'sqrt of a negative number'); return Math.sqrt(x); }`,
  /* Called for every value a walk reads: see kEq, kString, kDeepMerge. A value
     built from shared parts is thirty lines of program and a billion values
     to walk, so a walk counts what it reads and stops at the limit. */
  /* Called by a walk that calls itself, once per level it goes down, and
     undone when it comes back (finally): how deep a value goes is the
     program's choice, and the host's stack is not Elo's to run out of. */
  kDown: `function kDown(w) { if (++w[1] > ${MAX_VALUE_DEPTH}) throw new Error("${DEPTH_REFUSED}"); }`,
  kWalk: `function kWalk(w) { if (++w[0] > ${MAX_VALUE_SIZE}) throw new Error("${WALK_REFUSED}"); }`,
  /* What a program answers, read as its host will write it: every value of
     it once per place it stands, counted like any walk. Without a recursion,
     because how deep a value goes is the program's choice too. */
  kResult: `function kResult(v, tz) {
  const w = [0, 0], todo = [v], depths = [1];
  let text = 0;
  kWalk(w);
  while (todo.length > 0) {
    const x = todo.pop(), d = depths.pop();
    if (d > ${MAX_VALUE_DEPTH}) throw new Error("${DEPTH_REFUSED}");
    if (typeof x === 'string') text += x.length;
    else if (typeof x === 'function') throw new Error("The answer of a program holds a function where the program was not known to answer one, or inside a record or a list: what its host would do with it is not checked, so it is refused");
    else if (Array.isArray(x)) { for (let i = 0; i < x.length; i++) { kWalk(w); todo.push(kAt(x, i)); depths.push(d + 1); } }
    else if (kTypeOf(x) === 'Tuple') {
      for (const k of Object.keys(x)) {
        kWalk(w); text += k.length; todo.push(kMember(x, k)); depths.push(d + 1);
      }
    }
    if (text > ${MAX_ANSWER_LENGTH}) throw new Error("${ANSWER_REFUSED}");
  }
  return tz === undefined ? v : kLeave(v, tz, new Map());
}`,
  /* A program that is a function: what its host reads is what it answers. It
     is as many functions, each the answer of the one before, as the types of
     the program say (n): one more is one nobody looked at, which may call what
     its host gives it, and kResult refuses it. */
  kAnswers: `function kAnswers(f, tz, n = 1) {
  return (...args) => { const r = f(...args); return n > 1 ? kAnswers(r, tz, n - 1) : kResult(r, tz); };
}`,
  /* A date of the answer is the instant it is in the timezone of the program,
     and says it: a DateTime of Luxon has a timezone whatever it is, and the UTC
     that carries a calendar date is not the one of the program. Read again by
     Datetime(...), it is the same calendar date. An hour the clocks skip is the
     one after. A value without a date is the one it was, and one that stands at
     two places is converted once. */
  /* An hour the clocks repeat is the second one, on every target: Luxon takes
     the one or the other by the offset of the timezone. */
  kInstant: `function kInstant(v, zone) {
  const first = DateTime.fromMillis(v.setZone(zone, { keepLocalTime: true }).toMillis(), { zone });
  const offset = first.plus({ hours: 24 }).offset;
  const second = DateTime.fromMillis(v.toMillis() - offset * 60000, { zone });
  return second > first && second.offset === offset ? second : first;
}`,
  kLeave: `function kLeave(v, tz, seen) {
  if (v === null || typeof v !== 'object') return v;
  if (kIsDateTime(v)) return kIsCalendar(v) ? kInstant(v, tz === 'local' ? 'default' : tz) : v;
  if (seen.has(v)) return seen.get(v);
  let out = v;
  if (kIsInterval(v)) {
    const start = kLeave(v.start, tz, seen), end = kLeave(v.end, tz, seen);
    if (start !== v.start || end !== v.end) out = Interval.fromDateTimes(start, end);
  } else if (Array.isArray(v)) {
    const all = v.map(x => kLeave(x, tz, seen));
    if (all.some((x, i) => x !== kAt(v, i))) out = all;
  } else if (kTypeOf(v) === 'Tuple') {
    const all = {};
    let changed = false;
    for (const k of Object.keys(v)) {
      const x = kMember(v, k), y = kLeave(x, tz, seen);
      if (x !== y) changed = true;
      pSet(all, k, y);
    }
    if (changed) out = all;
  }
  seen.set(v, out);
  return out;
}`,
  kEq: `function kEq(l, r, w = [0, 0]) {
  kWalk(w);
  kDown(w);
  try {
  if (l === null || l === undefined) return r === null || r === undefined;
  if (l === r) return true;
  l = kCalendar(l); r = kCalendar(r);
  if (typeof l !== 'object' || typeof r !== 'object' || r === null) return false;
  if (Array.isArray(l) || Array.isArray(r)) return Array.isArray(l) && Array.isArray(r) && l.length === r.length && l.every((x, i) => kEq(x, kAt(r, i), w));
  const kind = kTypeOf(l);
  if (kind !== kTypeOf(r)) return false;
  if (kind === 'Interval') return l.equals(r);
  if (kind !== 'Tuple') return l.toMillis() === r.toMillis();
  const keys = Object.keys(l);
  return keys.length === Object.keys(r).length && keys.every(k => Object.prototype.hasOwnProperty.call(r, k) && kEq(kMember(l, k), kMember(r, k), w));
  } finally { w[1]--; }
}`,
  /* What two values that kEq holds equal have in common, as a text: unique
     looks a value up by it and compares only with what shares it, where it
     compared every element with every other. Equal values must have one key;
     two keys for unequal values are not needed, and what has no cheap key
     (an interval, a number that is not finite) has the name of its kind. */
  /* A text as itself when it is short, and as a number no other text has when
     it is not: ids holds the numbers given, and lives as long as one unique.
     A Map compares strings exactly, so it is all this needs, but V8 hashes a
     string of more than 16,383 characters to its length: a Map of long
     strings of one length compares each with every other. So a long text is
     looked up by pieces, and stands for the numbers of its pieces, until what
     is left is one piece. The level keeps apart a text and the numbers that
     spell it. A piece read counts as a value read. */
  kIntern: `function kIntern(s, w, ids) {
  if (s.length <= 64) return s;
  const id = t => {
    kWalk(w);
    let n = ids.get(t);
    if (n === undefined) { n = ids.size; ids.set(t, n); }
    return n;
  };
  let level = 0;
  while (s.length > 4096) {
    const pieces = [];
    for (let i = 0; i < s.length; i += 4096) pieces.push(id('P' + s.substring(i, i + 4096)));
    s = pieces.join(',');
    level++;
  }
  return '#' + id(level + ':' + s);
}`,
  kKey: `function kKey(x, w, ids) {
  kWalk(w);
  kDown(w);
  try {
  x = kCalendar(x);
  if (x === null || x === undefined) return 'N';
  if (typeof x === 'string') return 'S' + x.length + ':' + kIntern(x, w, ids);
  if (typeof x === 'boolean') return x ? 'B1' : 'B0';
  if (typeof x === 'number') return Number.isFinite(x) ? 'F' + x : 'F?';
  if (typeof x !== 'object') return typeof x;
  if (Array.isArray(x)) return '[' + x.map(e => kKey(e, w, ids)).join(',') + ']';
  const kind = kTypeOf(x);
  if (kind === 'Tuple') return '{' + Object.keys(x).sort().map(k => kKey(k, w, ids) + kKey(kMember(x, k), w, ids)).join(',') + '}';
  return kind === 'DateTime' || kind === 'Duration' ? kind + x.toMillis() : kind;
  } finally { w[1]--; }
}`,
  kUnique: `function kUnique(a) {
  const seen = new Map(), ids = new Map(), out = [], w = [0, 0];
  for (const x of a) {
    const key = kIntern(kKey(x, w, ids), w, ids), found = seen.get(key);
    if (found === undefined) seen.set(key, [x]);
    else if (found.some(y => kEq(x, y, w))) continue;
    else found.push(x);
    out.push(x);
  }
  return out;
}`,
  kNeq: `function kNeq(l, r) {
  return !kEq(l, r);
}`,
  kNeg: `function kNeg(v) {
  if (kIsDuration(v)) return v.negate();
  return -kArg(v, 'Int', 'Float');
}`,
  kPos: `function kPos(v) { return kArg(v, 'Int', 'Float'); }`,
  kTypeOf: `function kTypeOf(v) {
  if (v === null || v === undefined) return 'Null';
  if (typeof v === 'number') return Number.isInteger(v) ? 'Int' : 'Float';
  if (typeof v === 'boolean') return 'Bool';
  if (typeof v === 'string') return 'String';
  if (typeof v === 'function') return 'Function';
  if (Array.isArray(v)) return 'List';
  if (kIsDuration(v)) return 'Duration';
  if (kIsDateTime(v)) return 'DateTime';
  if (kIsInterval(v)) return 'Interval';
  return 'Tuple';
}`,
  kIsNull: `function kIsNull(v) { return v === null || v === undefined; }`,
  /* A member read must reach data, never the host prototype. A JavaScript
     property read walks the chain, so an absent key hands back Object.prototype
     or a builtin method (toString, map, call...) as a live function. Reading
     only an *own* property, and null otherwise, closes that for every name at
     once — a denylist cannot enumerate them — while leaving real data intact,
     since a key the author wrote is an own property that shadows any namesake
     on the prototype. This is the one guard; the name denylists in kFetch and
     kPatch are the older, narrower layer kept behind it. */
  kOwn: `function kOwn(o, k) { return Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null; }`,
  /* A dig that is not the default one: the ready-made kAttributes, or the one
     the host gave (kGiven). Asked for every field read, never about null, and
     what it does not answer is null. */
  kDig: `function kDig(o, k, dig) {
  if (o === null || o === undefined) return null;
  const x = dig(o, k);
  return x === undefined ? null : x;
}`,
  /* The ready-made dig for the objects of a host that trusts its programs:
     what the object holds or inherits, a getter of its class included, and no
     function. It is the one place that reads a name the program chose off the
     prototype chain, and only a compile with dig: 'attributes' emits it. */
  kAttributes: `function kAttributes(o, k) {
  if (k === '__proto__') return null;
  const x = o[k];
  return typeof x === 'function' ? null : x;
}`,
  /* The dig the host gave with this call, in the context. */
  kGiven: `function kGiven(c) {
  if (c === null || c === undefined || typeof c.dig !== 'function') throw new Error("This program was compiled with dig 'given': call it with a context that holds one, f(input, { dig })");
  return c.dig;
}`,
  /* Whether an object is of a class of the host, and not a record, which has
     no prototype or the one of its realm. */
  kInstance: `function kInstance(o) { const p = Object.getPrototypeOf(o); return p !== null && Object.getPrototypeOf(p) !== null; }`,
  kMember: `function kMember(o, k, dig) {
  if (dig) return kDig(o, k, dig);
  if (o === null || typeof o !== 'object' || kTypeOf(o) !== 'Tuple') return null;
  return kOwn(o, k);
}`,
  kFetch: `function kFetch(data, path, dig) {
  var FORBIDDEN = ['constructor', '__proto__', 'prototype', '__defineGetter__', '__defineSetter__', '__lookupGetter__', '__lookupSetter__'];
  /* A path that is not a list of segments has nothing to walk. Without this
     the for-of raised "path is not iterable" — an uncaught host exception from
     ordinary Elo source, which the security page promises cannot happen:
     fetch({a: 1}, {k: 42}) reached here through kFetchObject with 42. */
  if (!Array.isArray(path)) return null;
  let current = data;
  for (const segment of path) {
    if (current === null || current === undefined) return null;
    if (typeof segment === 'number') {
      current = kAt(current, segment);
    } else {
      if (!dig && (typeof current !== 'object' || current === null)) return null;
      /* A segment is a field name or an index. Anything else names no field: made a text, it called the toString it holds. */
      if (typeof segment !== 'string') return null;
      if (FORBIDDEN.indexOf(segment) !== -1) return null;
      current = kMember(current, segment, dig);
    }
  }
  return current === undefined ? null : current;
}`,
  kFetchObject: `function kFetchObject(data, paths, dig) {
  const result = {};
  for (const key of Object.keys(paths)) {
    /* pSet, not result[key] = …: a path object with a '__proto__' key would repoint the result's prototype instead of storing a value. */
    pSet(result, key, kFetch(data, kMember(paths, key), dig));
  }
  return result;
}`,
  /* `fetch(d, p)` has four forms and the *type* of `p` tells them apart. Where
     the type is unknown — a lambda parameter, a member read — the shape of the
     value has to, the way kMul asks whether its operand is a String. Before
     this the arity fallback chose the path form for every one of them, so the
     mapping form walked an object as if it were a list of segments. */
  kFetchAny: `function kFetchAny(data, path, dig) {
  if (typeof path === 'string') return kFetch(data, [path], dig);
  if (Array.isArray(path)) return kFetch(data, path, dig);
  if (kTypeOf(path) === 'Tuple') return kFetchObject(data, path, dig);
  return null;
}`,
  kPatch: `function kPatch(data, path, value) {
  var FORBIDDEN = ['constructor', '__proto__', 'prototype', '__defineGetter__', '__defineSetter__', '__lookupGetter__', '__lookupSetter__'];
  if (path.length === 0) return value;
  if (path.length > ${MAX_VALUE_DEPTH}) throw new Error("${DEPTH_REFUSED}");
  const seg = path[0];
  kSegment(seg);
  const rest = path.slice(1);
  /* A meta-property name is never a valid data key; writing (or reading) one would reach the host prototype chain, so reject it however the segment was supplied. A write coerces the key to a string, so a non-string segment must be coerced before the denylist too — otherwise an array or toString-bearing key slips past and lands on the coerced name. */
  const key = typeof seg === 'number' ? seg : String(seg);
  if (typeof key === 'string' && FORBIDDEN.indexOf(key) !== -1) throw new Error("patch() segment '" + key + "' is forbidden: this name would expose the host runtime and is not a valid Elo property.");
  const nextDefault = rest.length === 0 ? null : typeof rest[0] === 'number' ? [] : {};
  if (typeof key === 'number') {
    if (data !== null && data !== undefined && !Array.isArray(data)) throw new Error('cannot patch array index on non-array');
    /* A short expression (patch([], .N, 1)) must not force an N-element array:
       bound the fill, of all the indexes left in the path together, by the
       same limit as string repeat/pad. */
    if (path.reduce((n, x) => typeof x === 'number' ? n + x : n, 0) >= ${MAX_STRING_LENGTH}) throw new Error("Array length limit (${MAX_STRING_LENGTH}) exceeded; raise the limit maxStringLength of the compiler to allow larger arrays");
    const arr = Array.isArray(data) ? [...data] : [];
    while (arr.length <= key) arr.push(null);
    const existing = kAt(arr, key);
    /* The array is at least key + 1 long, so this replaces one element. */
    arr.splice(key, 1, kPatch(existing === null ? nextDefault : existing, rest, value));
    return arr;
  } else {
    if (Array.isArray(data)) throw new Error('cannot patch object key on array');
    const obj = kTypeOf(data) === 'Tuple' ? {...data} : {};
    const existing = kMember(obj, key);
    const patched = kPatch(existing === null || existing === undefined ? nextDefault : existing, rest, value);
    pSet(obj, key, patched);
    return obj;
  }
}`,
  kMerge: `function kMerge(a, b) {
  return {...a, ...b};
}`,
  kDeepMerge: `function kDeepMerge(a, b, w = [0, 0]) {
  kWalk(w);
  kDown(w);
  try {
  if (kTypeOf(a) !== 'Tuple' || kTypeOf(b) !== 'Tuple') return b;
  const result = {...a};
  for (const key of Object.keys(b)) {
    const merged = kDeepMerge(kMember(a, key), kMember(b, key), w);
    /* Reads through kMember and the write through pSet, so a __proto__ key is data both ways. */
    pSet(result, key, merged);
  }
  return result;
  } finally { w[1]--; }
}`,
  // Type selectors. The Int() selector on a value the compiler could not type:
  // a number truncates, as the typed Int(Float) emission does; anything else
  // goes through the schema parser, which is strict about what a String holds.
  kInt: `function kInt(v) { return typeof v === 'number' && Number.isFinite(v) ? Math.trunc(v) : pRead(pInt, v); }`,
  kBool: `function kBool(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === 'boolean') return v;
  if (typeof v === 'string') { if (v === 'true') return true; if (v === 'false') return false; }
  return null;
}`,
  // The one grammar every target reads a datetime in: a date, then an hour
  // and a minute at least. Luxon reads more of ISO 8601 than that: '12' was
  // today at noon and '2024' the first of January, which the others refuse.
  kIsoDatetime: `function kIsoDatetime(v) {
  return /^${DATETIME}$/.test(v);
}`,
  kDuration: `function kDuration(v) {
  if (v === null || v === undefined) return null;
  if (kIsDuration(v)) return v;
  if (typeof v === 'string' && kIsoDuration(v)) { const d = Duration.fromISO(v); return d.isValid ? d : null; }
  return null;
}`,
  // The one grammar every target reads a duration in, which is the literal's:
  // whole numbers of each unit, a fraction on the seconds only, no sign.
  kIsoDuration: `function kIsoDuration(v) {
  return /^${DURATION}$/.test(v);
}`,
  kData: `function kData(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === 'string') { try { return JSON.parse(v); } catch { return null; } }
  return v;
}`,
  kString: `function kString(v, w = [0, 0]) {
  kWalk(w);
  kDown(w);
  try {
  v = kCalendar(v);
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  if (typeof v === 'number') return String(v);
  if (typeof v === 'string') return "'" + v.replace(/\\\\/g, '\\\\\\\\').replace(/'/g, "\\\\'") + "'";
  if (kIsDuration(v)) return kIso(v);
  if (kIsDateTime(v)) {
    const iso = v.toISO();
    return iso.substring(11, 19) !== '00:00:00' ? 'D' + iso.substring(0, 19) : 'D' + iso.substring(0, 10);
  }
  if (!Array.isArray(v) && kTypeOf(v) !== 'Tuple') return kRefuse('a value with a text form', v);
  const parts = Array.isArray(v) ? v.map(e => kString(e, w)) : Object.keys(v).map(k => (/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(k) ? k : kString(k, w)) + ': ' + kString(kMember(v, k), w));
  kBounded(parts.reduce((n, part) => n + part.length + 2, 2));
  return Array.isArray(v) ? '[' + parts.join(', ') + ']' : '{' + parts.join(', ') + '}';
  } finally { w[1]--; }
}`,
  /* `String(x)` is a *conversion*; kString is a *rendering*. They differ on
     exactly one input — a string, which kString quotes so that `[1, 'a']`
     reads back as Elo — and `String:any` used to be kString, so a string that
     reached it through a lambda parameter came back as "'hello'". The typed
     `String:string` is the identity; this is what makes the dynamic path agree
     with it. The two helpers are both needed: a string *nested* in a list is
     still rendered. */
  /* A duration as text, one for a length whatever wrote it: PT90M and PT1H * 1.5
     are PT1H30M on every target. Years and months stay apart, as a month is not
     a number of days, and each part has its own sign. */
  kIso: `function kIso(d) {
  const { years = 0, months = 0 } = d.toObject();
  let ms = Math.floor(d.toMillis() - (years * 365 + months * 30) * 86400000 + 0.5);
  const sign = ms < 0 ? -1 : 1;
  ms = Math.abs(ms);
  const part = (n, unit) => (n === 0 ? '' : n + unit);
  const day = part(years, 'Y') + part(months, 'M') + part(sign * Math.floor(ms / 86400000), 'D');
  const time = part(sign * (Math.floor(ms / 3600000) % 24), 'H') + part(sign * (Math.floor(ms / 60000) % 60), 'M') + part(sign * (ms % 60000) / 1000, 'S');
  return day === '' && time === '' ? 'PT0S' : 'P' + day + (time === '' ? '' : 'T' + time);
}`,
  kToString: `function kToString(v) {
  return typeof v === 'string' ? v : kString(v);
}`,
  kUnion: `function kUnion(a, b) {
  return Interval.fromDateTimes(DateTime.min(a.start, b.start), DateTime.max(a.end, b.end));
}`,
  // Whether a value is true in a condition: neither null nor false.
  kTruthy: `function kTruthy(v) {
  return v !== null && v !== undefined && v !== false;
}`,
  kSplit: `function kSplit(s, sep) {
  kSearch(s, sep);
  return sep === '' ? [...s] : s === '' ? [] : s.split(sep);
}`,
  // The fields of an extract template, or null: each separator at its first
  // occurrence after the one before, and the last field to the end of the
  // text when nothing follows it. One pass, whatever the text.
  kExtract: `function kExtract(s, seps) {
  if (typeof s !== 'string') return null;
  const out = [];
  seps.forEach(sep => kSearch(s, sep));
  let pos = s.indexOf(seps[0]);
  if (pos < 0) return null;
  pos += seps[0].length;
  for (let i = 1; i < seps.length; i++) {
    if (i === seps.length - 1 && seps[i] === '') { out.push(s.slice(pos)); break; }
    const at = s.indexOf(seps[i], pos);
    if (at < 0) return null;
    out.push(s.slice(pos, at));
    pos = at + seps[i].length;
  }
  return out;
}`,
  kIntersection: `function kIntersection(a, b) {
  const s = DateTime.max(a.start, b.start);
  const e = DateTime.min(a.end, b.end);
  return s >= e ? Interval.fromDateTimes(s, s) : Interval.fromDateTimes(s, e);
}`,

  // Parser helpers - return Result: { success, path, message, value, cause, kind, label }
  //
  // `kind` and `label` are what a host branches on, and say what the message
  // says in prose: a value refused ('schema'), a value that never arrived
  // ('missing'), or a named constraint that did not hold ('constraint', with
  // its label). They are set by the site that fails, so rewording a message
  // leaves them alone.
  /* Store a key as data, whatever it is called. `o['__proto__'] = v` runs the
     [[Prototype]] setter rather than storing anything: a primitive is dropped
     and an object becomes the result's prototype. Every helper that builds an
     object from keys it did not choose needs this. */
  pSet: `function pSet(o, k, v) {
  if (k === '__proto__') { Object.defineProperty(o, k, { value: v, writable: true, enumerable: true, configurable: true }); return; }
  o[k] = v;
}`,
  /* A parser reads a value and answers what it holds: `(v, w) => value`, where
     w is the walk's count, its depth and its failure. A refusal is written in
     w[2] and nowhere else: the answer of a parser is always a value, so no
     value a host or a program hands over can pass for a failure, and one that
     somebody forgot to look at is still there for pRead to raise. The path is
     built on the way out, from the inside, so that a value that is accepted
     pays nothing for it. */
  /* A string in a message, cut: a message is written for every alternative of a
     union that refuses, and a string can be a million characters. */
  kQuote: `function kQuote(s) { return JSON.stringify(s.length > 100 ? s.slice(0, 100) + '...' : s); }`,
  pFail: `function pFail(w, m, k, l) { w[2] = { path: '', message: m, kind: k || 'schema', label: l }; return null; }`,
  // The failure of a part, seen from the value that holds it.
  pUnder: `function pUnder(w, k) { w[2].path = '.' + k + w[2].path; return null; }`,
  pAny: `function pAny(v, w) { return v; }`,
  pNull: `function pNull(v, w) {
  if (v === null || v === undefined) return null;
  return pFail(w, 'expected Null, got ' + typeof v);
}`,
  pString: `function pString(v, w) {
  if (typeof v === 'string') return v;
  return pFail(w, 'expected String, got ' + (v === null ? 'Null' : typeof v));
}`,
  pInt: `function pInt(v, w) {
  if (typeof v === 'number' && Number.isInteger(v)) return v;
  if (typeof v === 'string' && /^${SPACES}${WHOLE}${SPACES}$/.test(v)) {
    const n = parseInt(v, 10);
    return Number.isFinite(n) ? n : pFail(w, 'a whole number is one a float holds, of at most 1024 bits');
  }
  return pFail(w, 'expected Int, got ' + (v === null ? 'Null' : typeof v === 'string' ? kQuote(v) : typeof v));
}`,
  pBool: `function pBool(v, w) {
  if (typeof v === 'boolean') return v;
  if (v === 'true') return true;
  if (v === 'false') return false;
  return pFail(w, 'expected Bool, got ' + (v === null ? 'Null' : typeof v === 'string' ? kQuote(v) : typeof v));
}`,
  pDatetime: `function pDatetime(v, w, tz) {
  const d = kReadDatetime(v, tz);
  if (kIsYear(d)) return d;
  return pFail(w, 'expected Datetime, got ' + (v === null ? 'Null' : typeof v === 'string' ? 'invalid datetime ' + kQuote(v) : typeof v));
}`,
  /* The parser of a declared field, which a schema calls with a value and its
     path: the timezone of the program is held here. */
  pDatetimeIn: `function pDatetimeIn(tz) { return (v, w) => pDatetime(v, w, tz); }`,
  pFloat: `function pFloat(v, w) {
  if (typeof v === 'number') return v;
  if (typeof v === 'string' && /^${SPACES}${DECIMAL}${SPACES}$/.test(v)) return parseFloat(v);
  return pFail(w, 'expected Float, got ' + (v === null ? 'Null' : typeof v === 'string' ? kQuote(v) : typeof v));
}`,
  pDate: `function pDate(v, w, tz) {
  const d = typeof v !== 'string' || /^${DATE}$/.test(v) ? kReadDatetime(v, tz) : null;
  if (kIsYear(d)) return d.startOf('day');
  return pFail(w, 'expected Date (YYYY-MM-DD), got ' + (v === null ? 'Null' : typeof v === 'string' ? kQuote(v) : typeof v));
}`,
  pDateIn: `function pDateIn(tz) { return (v, w) => pDate(v, w, tz); }`,
  pDuration: `function pDuration(v, w) {
  if (kIsDuration(v)) return v;
  /* Duration(interval) is the interval's length on the typed path, so the
     unknown-type path has to answer the same rather than refuse. */
  if (kIsInterval(v)) return v.end.diff(v.start);
  if (typeof v === 'string' && kIsoDuration(v)) { const d = Duration.fromISO(v); if (d.isValid) return d; }
  return pFail(w, 'expected Duration (ISO 8601), got ' + (v === null ? 'Null' : typeof v === 'string' ? kQuote(v) : typeof v));
}`,
  pData: `function pData(v, w) {
  if (typeof v === 'string') { try { return JSON.parse(v); } catch { return pFail(w, 'invalid JSON: ' + kQuote(v)); } }
  return v;
}`,
  /* `__proto__` is a legal Elo identifier, so it is a legal schema key and a
     legal data key. In JavaScript it is neither by default: reading v['__proto__']
     yields the input's prototype rather than its own property, and writing
     o['__proto__'] runs the [[Prototype]] setter — which silently drops a
     primitive and, for an object, repoints the result's prototype at the
     attacker's data. kMember and pSet keep it a data key on both sides, as
     kFetchObject, kPatch and kDeepMerge already do. */
  pSchema: `function pSchema(props, extrasMode, extrasParser, dig) {
  const known = new Map(props);
  return (v, w) => {
    if (typeof v !== 'object' || v === null || kTypeOf(v) !== 'Tuple') return pFail(w, 'expected object, got ' + (v === null ? 'Null' : typeof v));
    const o = {};
    for (const [key, parser, optional] of props) {
      kWalk(w);
      const x = dig ? kDig(v, key, dig) : kOwn(v, key);
      if (optional && x == null) continue;
      const r = parser(x, w);
      if (w[2]) {
        if (!Object.prototype.hasOwnProperty.call(v, key) && !(dig && x !== null)) w[2].kind = 'missing';
        return pUnder(w, key);
      }
      pSet(o, key, r);
    }
    /* Under a dig, an object of a class of the host has the fields the schema names, and no others to look for. */
    if (dig && kInstance(v)) return o;
    if (extrasMode === 'closed') {
      for (const k in v) if (!known.has(k)) { pFail(w, 'unexpected attribute'); return pUnder(w, k); }
    } else if (extrasMode === 'typed' && extrasParser) {
      for (const k in v) {
        if (known.has(k)) continue;
        kWalk(w);
        const r = extrasParser(kOwn(v, k), w);
        if (w[2]) return pUnder(w, k);
        pSet(o, k, r);
      }
    }
    return o;
  };
}`,
  pArray: `function pArray(elemParser) {
  return (v, w) => {
    if (!Array.isArray(v)) return pFail(w, 'expected array, got ' + (v === null ? 'Null' : typeof v));
    const a = [];
    for (let i = 0; i < v.length; i++) {
      kWalk(w);
      const r = elemParser(v[i], w);
      if (w[2]) return pUnder(w, i);
      a.push(r);
    }
    return a;
  };
}`,
  /* An alternative that refuses has read the value, and the next reads it
     again: it is counted, as a named type can stand for thousands. */
  pUnion: `function pUnion(parsers) {
  return (v, w) => {
    for (const up of parsers) {
      const r = up(v, w);
      if (!w[2]) return r;
      w[2] = null;
      kWalk(w);
    }
    return pFail(w, 'no union alternative matched');
  };
}`,
  pSubtype: `function pSubtype(baseParser, checks) {
  return (v, w) => {
    const r = baseParser(v, w);
    if (w[2]) return null;
    for (const [message, label, fn] of checks) {
      if (!fn(r)) return pFail(w, message, 'constraint', label);
    }
    return r;
  };
}`,
  // The message is for a human and is not promised to anyone; `kind`, `path`
  // and `label` are the host's, and carry what it used to read out of the prose.
  pRead: `function pRead(parser, v) {
  const w = [0, 0, null];
  const r = parser(v, w);
  if (!w[2]) return r;
  const { path, message, kind, label } = w[2];
  const e = new Error((path || '.') + ': ' + message);
  e.kind = kind;
  e.path = path || '.';
  if (label) e.label = label;
  throw e;
}`,
  // A guard or a check: no path, since it is about the expression it guards
  // rather than about a place in the input.
  pRaise: `function pRaise(k, l, m) {
  const e = new Error(m);
  e.kind = k;
  if (l) e.label = l;
  throw e;
}`,
});

/** Said of a Hash whose keys are texts: see k_field. */
const TEXT_KEYS = 'expected a record whose keys are symbols, got one whose keys are texts: read JSON with symbolize_names: true, or convert it with deep_symbolize_keys';

/**
 * Ruby parser helper function snippets.
 * These are embedded in compiled Ruby output when type definitions are used.
 */
const rubyHelpers = (MAX_STRING_LENGTH: number, MAX_SEARCH_COST: number, SEARCH_REFUSED: string, MAX_VALUE_SIZE: number, WALK_REFUSED: string, MAX_VALUE_DEPTH: number, DEPTH_REFUSED: string, MAX_ANSWER_LENGTH: number, ANSWER_REFUSED: string, MAX_RUN_DEPTH: number, RUN_REFUSED: string): Record<string, string> => ({
  // String#split drops trailing empty parts, and reads ' ' as "any whitespace".
  k_split: `def k_split(s, sep)
  k_search(s, sep)
  return [] if s.empty?
  return s.chars if sep.empty?
  s.split(Regexp.new(Regexp.escape(sep)), -1)
end`,
  // The fields of an extract template, or nil: see kExtract in JavaScript.
  k_extract: `def k_extract(s, seps)
  return nil unless s.is_a?(String)
  seps.each { |sep| k_search(s, sep) }
  pos = s.index(seps[0])
  return nil if pos.nil?
  pos += seps[0].length
  out = []
  (1...seps.length).each do |i|
    if i == seps.length - 1 && seps[i].empty?
      out << s[pos..]
      break
    end
    at = s.index(seps[i], pos)
    return nil if at.nil?
    out << s[pos...at]
    pos = at + seps[i].length
  end
  out
end`,
  // Whether a value is true in a condition: neither nil nor false, as a Bool.
  k_truthy: `def k_truthy(v)
  v ? true : false
end`,
  // Called before every search in a text: see MAX_SEARCH_COST.
  k_search: `def k_search(s, x)
  raise "${SEARCH_REFUSED}" if (s.length - x.length) * x.length > ${MAX_SEARCH_COST}
end`,
  k_index_of: `def k_index_of(s, x)
  k_search(s, x)
  s.index(x)
end`,
  k_replace: `def k_replace(s, a, b)
  k_search(s, a)
  return s unless s.include?(a)
  k_bounded(s.length - a.length + b.length)
  s.sub(a) { b }
end`,
  // Two strings, or two lists, as one: see kCat in JavaScript.
  k_cat: `def k_cat(l, r)
  k_bounded(l.length + r.length)
  l + r
end`,
  k_flat: `def k_flat(a)
  k_bounded(a.sum { |x| Array === x ? x.length : 1 })
  a.flatten(1)
end`,
  k_substring: `def k_substring(s, start, length)
  from = [0, start].max
  s[from...[from, start + length].max] || ''
end`,
  k_slice: `def k_slice(s, from, to)
  from = [0, s.length + from].max if from < 0
  to = [0, s.length + to].max if to < 0
  s[from...[from, to].max] || ''
end`,
  // The calendar date an instant reads as in the timezone of the program: a
  // DateTime at offset 0, as a literal is. 'local' is the timezone of the host:
  // Time.zone, which Rails sets, or else the one of the machine.
  // The timezone of a name, or nil for the one of the machine. A name Ruby does
  // not know is not the machine's.
  k_zone: `def k_zone(tz)
  return Time.zone if tz == 'local'
  ActiveSupport::TimeZone[tz] || raise("Unknown timezone: " + tz)
end`,
  k_wall: `def k_wall(v, tz)
  zone = k_zone(tz)
  (zone ? v.in_time_zone(zone) : v.getutc.getlocal).to_datetime.change(offset: 0).new_start(Date::GREGORIAN)
end`,
  k_now: `def k_now(tz)
  k_wall(Time.now, tz)
end`,
  k_today: `def k_today(tz)
  k_now(tz).to_date
end`,
  // A Time and a DateTime are instants, unless the DateTime is one of Elo's.
  k_host: `def k_host(v, tz)
  return k_at(v) if v.instance_of?(Date)
  return k_wall(v, tz) if Time === v || (DateTime === v && !k_is_calendar(v))
  v
end`,
  k_datetime: `def k_datetime(v, tz)
  d = k_host(v, tz)
  if String === v && v.match?(/\\A${DATETIME}\\z/)
    d = (DateTime.iso8601(v, Date::GREGORIAN) rescue nil)
    d = k_wall(d, tz) if d && v.match?(/${OFFSET}\\z/)
  end
  return d if DateTime === d && d.year >= 1 && d.year <= 9999
  raise p_err(".: expected Datetime, got #{String === v ? 'invalid datetime ' + k_quote(v) : k_type_of(v)}", 'schema', '.', nil)
end`,
  k_date: `def k_date(v, tz)
  return v if v.instance_of?(Date)
  return k_datetime(v, tz).to_date if Date === v || Time === v
  d = String === v && v.match?(/\\A${DATE}\\z/) ? (Date.iso8601(v, Date::GREGORIAN) rescue nil) : nil
  return d if d && d.year >= 1
  raise p_err(".: expected Date (YYYY-MM-DD), got #{String === v ? k_quote(v) : k_type_of(v)}", 'schema', '.', nil)
end`,
  k_int: `def k_int(v)
  return v if Integer === v
  return v.to_i if Numeric === v && !k_duration(v) && v.finite?
  if String === v && v.match?(/\\A${SPACES}${WHOLE}${SPACES}\\z/)
    p_raise('schema', nil, 'a whole number is one a float holds, of at most 1024 bits') if v.strip.length > 400
    return k_whole(v.strip.to_i)
  end
  raise p_err(".: expected Int, got #{String === v ? k_quote(v) : k_type_of(v)}", 'schema', '.', nil)
end`,
  k_segment: `def k_segment(seg)
  return if String === seg || Symbol === seg || (Integer === seg && seg >= 0)
  p_raise('schema', nil, "expected a field name or an index in a path, got #{k_type_of(seg)}")
end`,
  k_interval: `def k_interval(v)
  return v if Range === v
  k_arg(v, 'Tuple')
  k_span(k_arg(v[:start], 'DateTime'), k_arg(v[:end], 'DateTime'))
end`,
  // An interval from its bounds, in order: see kSpan in JavaScript.
  k_span: `def k_span(s, e)
  p_raise('schema', nil, 'an interval cannot end before it starts') if s > e
  (s..e)
end`,
  k_replace_all: `def k_replace_all(s, a, b)
  k_search(s, a)
  k_bounded(s.length + (a.empty? ? s.length + 1 : s.scan(a).length) * (b.length - a.length))
  s.gsub(a) { b }
end`,
  k_join: `def k_join(a, sep)
  parts = a.map { |x| x.nil? ? '' : k_to_string(k_arg(x, 'String', 'Int', 'Float', 'Bool')) }
  k_bounded(parts.sum { |part| part.length } + sep.length * [0, a.length - 1].max)
  parts.join(sep)
end`,
  k_bounded: `def k_bounded(n)
  raise "String length limit (${MAX_STRING_LENGTH}) exceeded; raise the limit maxStringLength of the compiler to allow larger strings" if n > ${MAX_STRING_LENGTH}
end`,
  k_contains: `def k_contains(s, x)
  w = [0, 0]
  return s.any? { |y| k_eq(y, x, w) } if Array === s
  k_search(s, k_arg(x, 'String'))
  s.include?(x)
end`,
  // What two values that k_eq holds equal have in common: see kKey in
  // JavaScript. A Hash looks an Array up by what it holds, so the key is one;
  // 1 and 1.0 are one number, and two times are one instant whatever their class.
  k_key: `def k_key(x, w)
  k_walk(w)
  k_down(w)
  begin
  x = k_num(x)
  k = k_type_of(x)
  return [k, x.map { |e| k_key(e, w) }] if k == 'List'
  return [k, x.map { |key, v| [key.to_s, k_key(v, w)] }.sort_by { |pair| pair[0] }] if k == 'Tuple'
  return ['Float', x] if k == 'Int'
  return ['Float', x.finite? && x == x.floor ? x.to_i : x] if k == 'Float'
  return [k, x] if k == 'Null' || k == 'Bool' || k == 'String'
  return [k, k_key(x.value, w)] if k == 'Duration'
  return [k, (Time === x ? x.to_datetime : x).ajd] if k == 'DateTime'
  [k]
  ensure
    w[1] -= 1
  end
end`,
  k_unique: `def k_unique(a)
  seen = {}
  w = [0, 0]
  a.select do |x|
    key = k_key(x, w)
    found = seen[key]
    if found.nil?
      seen[key] = [x]
      true
    elsif found.any? { |y| k_eq(x, y, w) }
      false
    else
      found << x
      true
    end
  end
end`,
  // Called for every value a walk reads: see k_eq, k_string, k_deep_merge.
  // Called by a walk that calls itself, once per level: see kDown in JavaScript.
  k_down: `def k_down(w)
  w[1] += 1
  raise "${DEPTH_REFUSED}" if w[1] > ${MAX_VALUE_DEPTH}
end`,
  k_walk: `def k_walk(w)
  w[0] += 1
  raise "${WALK_REFUSED}" if w[0] > ${MAX_VALUE_SIZE}
end`,
  // What a program answers, read as its host will write it: see kResult in
  // JavaScript.
  k_result: `def k_result(v, tz)
  w = [0, 0]
  todo = [[v, 1]]
  text = 0
  k_walk(w)
  until todo.empty?
    x, d = todo.pop
    raise "${DEPTH_REFUSED}" if d > ${MAX_VALUE_DEPTH}
    if x.is_a?(String) then text += x.length
    elsif Integer === x
      raise "The answer of a program holds a whole number of more than 1024 bits, which no float holds and a host cannot write as a number: it is refused" if x.bit_length > 1024
      text += x.bit_length / 3
    elsif x.is_a?(Proc) then raise "The answer of a program holds a function where the program was not known to answer one, or inside a record or a list: what its host would do with it is not checked, so it is refused"
    elsif x.is_a?(Array) then x.each { |e| k_walk(w); todo.push([e, d + 1]) }
    elsif x.is_a?(Hash)
      x.each do |k, e|
        k_walk(w)
        text += k.to_s.length
        todo.push([e, d + 1])
      end
    end
    raise "${ANSWER_REFUSED}" if text > ${MAX_ANSWER_LENGTH}
  end
  k_leave(v, tz, {}.compare_by_identity)
end`,
  // A program that is a function: see kAnswers in JavaScript.
  k_answers: `def k_answers(f, tz, n = 1)
  lambda do |*args|
    r = f.call(*args)
    n > 1 ? k_answers(r, tz, n - 1) : k_result(r, tz)
  end
end`,
  // A date of the answer, as the instant it is in the timezone of the program:
  // see kLeave in JavaScript. A Date has no timezone in Ruby, and stays one.
  k_leave: `def k_leave(v, tz, seen)
  return k_instant(v, tz) if defined?(DateTime) && DateTime === v
  return v unless v.is_a?(Array) || v.is_a?(Hash) || v.instance_of?(Range)
  return seen[v] if seen.key?(v)
  out = v
  if v.is_a?(Array)
    all = v.map { |x| k_leave(x, tz, seen) }
    out = all unless all.each_with_index.all? { |x, i| x.equal?(v[i]) }
  elsif v.is_a?(Hash)
    all = v.transform_values { |x| k_leave(x, tz, seen) }
    out = all unless all.all? { |k, x| x.equal?(v[k]) }
  else
    from = k_leave(v.begin, tz, seen)
    to = k_leave(v.end, tz, seen)
    out = Range.new(from, to, v.exclude_end?) unless from.equal?(v.begin) && to.equal?(v.end)
  end
  seen[v] = out
end`,
  // An hour the clocks repeat is the second one: see kInstant in JavaScript.
  k_instant: `def k_instant(v, tz)
  return v unless k_is_calendar(v)
  zone = k_zone(tz)
  parts = [v.year, v.month, v.day, v.hour, v.minute, v.sec + v.sec_fraction]
  t = zone ? zone.local(*parts) : Time.local(*parts)
  offset = (t + 86400).utc_offset
  wall = Time.utc(*parts) - offset
  second = zone ? zone.at(wall) : Time.at(wall)
  t = second if second > t && second.utc_offset == offset
  DateTime.new(t.year, t.month, t.day, t.hour, t.min, t.sec + v.sec_fraction, Rational(t.utc_offset, 86400))
end`,
  // A calendar date is a DateTime at offset 0, which is what the host's own in
  // UTC is. Elo's are marked by the calendar they are counted in, the Gregorian
  // one for all time, which every operation on a DateTime keeps.
  k_is_calendar: `def k_is_calendar(v)
  v.start == Date::GREGORIAN && v.offset == 0
end`,
  // The midnight a day starts with.
  k_at: `def k_at(v)
  v.instance_of?(Date) ? DateTime.new(v.year, v.month, v.day, 0, 0, 0, 0, Date::GREGORIAN) : v
end`,
  k_eq: `def k_eq(l, r, w = [0, 0])
  k_walk(w)
  k_down(w)
  begin
  k = k_pair(l, r)
  return false if k.nil?
  return l.length == r.length && l.each_with_index.all? { |x, i| k_eq(x, r[i], w) } if k == 'List'
  return l.length == r.length && l.all? { |key, x| r.key?(key) && k_eq(x, r[key], w) } if k == 'Tuple'
  k_num(l) == k_num(r)
  ensure
    w[1] -= 1
  end
end`,
  k_avg: `def k_avg(a)
  a.empty? ? nil : k_div(k_sum(a, 0), a.length)
end`,
  // Texts, or lists, are put together once: see kSum in JavaScript.
  k_sum: `def k_sum(a, init)
  all = [init] + a
  if all.all? { |x| String === x } || all.all? { |x| Array === x }
    k_bounded(all.sum { |x| x.length })
    return String === init ? all.join : all.flatten(1)
  end
  a.reduce(init) { |x, y| k_add(x, y) }
end`,
  k_max: `def k_max(a)
  a.reduce { |x, y| k_max2(x, y) }
end`,
  k_min: `def k_min(a)
  a.reduce { |x, y| k_min2(x, y) }
end`,
  k_max2: `def k_max2(a, b)
  k_lt(a, b) ? b : a
end`,
  k_min2: `def k_min2(a, b)
  k_lt(b, a) ? b : a
end`,
  // The keys are held to one comparable kind in one pass, and Ruby orders them
  // then: checking each pair as it is compared made a sort of 100,000 numbers
  // take seconds. A list of one is never compared, and never was.
  k_sort_by: `def k_sort_by(a, f)
  keyed = a.each_with_index.map { |x, i| [f.call(x), i, x] }
  keyed.each { |k| k_ordered(keyed[0][0], k[0]) } if keyed.length > 1
  keyed.sort { |x, y| c = (x[0] <=> y[0]) || 0; c == 0 ? x[1] <=> y[1] : c }.map { |pair| pair.last }
end`,
  k_sort: `def k_sort(a)
  k_sort_by(a, ->(x) { x })
end`,
  k_cmp: `def k_cmp(l, r)
  return -1 if k_lt(l, r)
  k_lt(r, l) ? 1 : 0
end`,
  k_gte: `def k_gte(l, r)
  k_ordered(l, r)
  k_num(l) >= k_num(r)
end`,
  k_lte: `def k_lte(l, r)
  k_ordered(l, r)
  k_num(l) <= k_num(r)
end`,
  k_gt: `def k_gt(l, r)
  k_ordered(l, r)
  k_num(l) > k_num(r)
end`,
  k_lt: `def k_lt(l, r)
  k_ordered(l, r)
  k_num(l) < k_num(r)
end`,
  k_ordered: `def k_ordered(l, r)
  return if ['Float', 'String', 'DateTime', 'Duration'].include?(k_pair(l, r))
  p_raise('schema', nil, "expected two comparable values, got #{k_type_of(l)} and #{k_type_of(r)}")
end`,
  k_pair: `def k_pair(l, r)
  a = k_type_of(l)
  b = k_type_of(r)
  a = 'Float' if a == 'Int'
  b = 'Float' if b == 'Int'
  a == b ? a : nil
end`,
  k_no_operator: `def k_no_operator(op, l, r)
  p_raise('schema', nil, "#{k_type_of(l)} #{op} #{k_type_of(r)} is not an Elo operation")
end`,
  k_refuse: `def k_refuse(expected, v)
  p_raise('schema', nil, "expected #{expected}, got #{k_type_of(v)}")
end`,
  // A BigDecimal is what a database driver hands the host for a numeric
  // column, and a Float to Elo, as a Rational is: the helpers that ask Float
  // its own questions (finite?, Math) take the float of it first.
  // A whole number is one a float holds. Ruby and Python have no end to one,
  // JavaScript computes in floats, and past a float Python raises its own
  // OverflowError as soon as one meets a float. Every whole number Elo makes
  // or is given passes here: k_num for an operand, and what ^, *, + and -
  // answer.
  k_whole: `def k_whole(n)
  return n unless Integer === n && n.bit_length >= 1024
  p_raise('schema', nil, 'a whole number is one a float holds, of at most 1024 bits') if n.bit_length > 1024 || n.abs > ((1 << 53) - 1) << 971
  n
end`,
  k_plus: `def k_plus(l, r)
  k_whole(l + r)
end`,
  k_minus: `def k_minus(l, r)
  k_whole(l - r)
end`,
  // A date of the host that nothing coerced: see kCalendar in JavaScript.
  k_calendar: `def k_calendar(v)
  p_raise('schema', nil, "expected a date without a timezone, got one at #{v.strftime('%:z')}: read it with Datetime(...), Date(...) or a schema") if v.strftime('%z').to_i != 0
  k_is_calendar(v = v.to_datetime) ? v : v.new_start(Date::GREGORIAN)
end`,
  k_num: `def k_num(v)
  return v if Float === v
  return k_nominal(v) if k_duration(v)
  return k_calendar(v) if Time === v || (defined?(DateTime) && DateTime === v)
  Numeric === v && !(Integer === v) && !(Float === v) ? v.to_f : k_whole(v)
end`,
  k_arg: `def k_arg(v, *kinds)
  v = k_num(v)
  k = k_type_of(v)
  return v if kinds.include?(k)
  return v.to_i if k == 'Float' && kinds.include?('Int') && v.finite? && v == v.floor
  k_refuse(kinds.join(' or '), v)
end`,
  // A Date is a DateTime to Elo and another class to Ruby, without the hour
  // and the minute: where the compiler holds a value for a Datetime without
  // having seen it built, a Date is not one.
  k_held_datetime: `def k_held_datetime(v, *kinds)
  k_arg(v, *kinds)
  k_refuse('Datetime', v) if v.instance_of?(Date)
  v
end`,
  // Asked without naming the constant when it is not there: a program without
  // temporal values runs on plain Ruby, and no value of it can be a Duration.
  k_duration: `def k_duration(v)
  defined?(ActiveSupport::Duration) ? ActiveSupport::Duration.===(v) : false
end`,
  k_type_of: `def k_type_of(v)
  return 'Duration' if k_duration(v)
  return 'DateTime' if Time === v || (defined?(Date) ? Date.===(v) : false)
  case v
  when nil then 'Null'
  when Integer then 'Int'
  when Float, Numeric then 'Float'
  when true, false then 'Bool'
  when String then 'String'
  when Proc then 'Function'
  when Array then 'List'
  when Range then 'Interval'
  when Hash then k_record(v)
  else 'Unknown'
  end
end`,
  // A class test in a helper is written `Klass === v`, never `v.is_a?(Klass)`.
  //
  // `ActiveSupport::Duration#is_a?` delegates to the Duration's numeric value,
  // so `P2D.is_a?(Integer)` is **true** — and so is `instance_of?(Integer)`,
  // which goes through the same `method_missing`. `Integer === P2D` is false,
  // because `Module#===` does the real class check. Every dispatcher below
  // receives operands whose types nothing knows, so the difference is not
  // academic: `k_div` took its Integer branch for `P2D / 2` and answered the
  // Float 86400.0 where the typed path answers a Duration, and `k_mul` would
  // have taken a Duration for the repeat count of a String.
  //
  // What a String has to look like to be a Float. Kernel#Float is not that
  // question: it answers 1.0 for "1." on Ruby 3.4 and raises on 3.2, so the
  // same Elo program would mean two things depending on the host's Ruby. The
  // grammar is the one the other three targets accept.
  // The one grammar every target reads a duration in. ActiveSupport refuses
  // weeks beside another unit, so those are counted in days.
  k_parse_duration: `def k_parse_duration(s)
  m = String === s ? s.match(/\\A${DURATION}\\z/) : nil
  return nil unless m
  return k_nominal(ActiveSupport::Duration.parse(s)) if m[3].nil? || m.captures.compact.length == 1
  k_nominal(ActiveSupport::Duration.parse("P#{m[1].to_i}Y#{m[2].to_i}M#{m[3].to_i * 7 + m[4].to_i}DT#{m[5].to_i}H#{m[6].to_i}M#{m[7] || 0}S"))
end`,
  // The length ActiveSupport gives a month is a twelfth of an average year. A
  // month of Elo is 30 days long and a year 365, where a length is asked: the
  // parts stay what they are, and still shift a date by the calendar.
  k_nominal: `def k_nominal(d)
  parts = d.parts
  return d unless parts.key?(:years) || parts.key?(:months)
  days = { years: 365, months: 30, weeks: 7, days: 1 }
  seconds = { hours: 3600, minutes: 60, seconds: 1 }
  ActiveSupport::Duration.new(parts.sum { |unit, n| n * (days.key?(unit) ? days[unit] * 86400 : seconds[unit]) }, parts)
end`,
  // A length in seconds, to the millisecond, whole when it is.
  k_seconds: `def k_seconds(x)
  s = (x * 1000).round / 1000.0
  ActiveSupport::Duration.seconds(s == s.to_i ? s.to_i : s)
end`,
  k_to_duration: `def k_to_duration(v)
  return k_nominal(v) if k_duration(v)
  return k_seconds((v.last - v.first) * 86400) if Range === v
  d = k_parse_duration(v)
  return d if d
  raise p_err(".: expected Duration (ISO 8601), got #{String === v ? k_quote(v) : k_type_of(v)}", 'schema', '.', nil)
end`,
  k_to_bool: `def k_to_bool(v)
  return v if true == v || false == v
  return true if v == 'true'
  return false if v == 'false'
  raise p_err(".: expected Bool, got #{String === v ? k_quote(v) : k_type_of(v)}", 'schema', '.', nil)
end`,
  // Ruby's to_f stops at a dot no digit follows, so `1.e2` was 1: the dot goes first.
  k_to_float: `def k_to_float(v)
  return k_whole(v).to_f if Numeric === v
  return v.strip.sub(/[.](?=[eE]|\\z)/, '').to_f if String === v && v.match?(/\\A${SPACES}${DECIMAL}${SPACES}\\z/)
  raise p_err(".: expected Float, got #{String === v ? k_quote(v) : k_type_of(v)}", 'schema', '.', nil)
end`,
  k_float: `def k_float(v)
  return k_whole(v).to_f if Numeric === v
  raise ArgumentError, "not a Float: #{k_quote(v)}" unless v.match?(/\\A${SPACES}${DECIMAL}${SPACES}\\z/)
  v.strip.sub(/[.](?=[eE]|\\z)/, '').to_f
end`,
  k_str_mul: `def k_str_mul(s, n)
  return '' if n <= 0 || s.empty?
  raise "String length limit (${MAX_STRING_LENGTH}) exceeded; raise the limit maxStringLength of the compiler to allow larger strings" if s.length * n > ${MAX_STRING_LENGTH}
  s * n
end`,
  // A function reaches a list function's block only as a Proc. A Symbol would
  // be turned into a method call by `&`, and a host object into its method.
  k_proc: `def k_proc(f)
  p_raise('schema', nil, "expected Function, got #{f.nil? ? 'Null' : f.class}") unless Proc === f
  f
end`,
  k_neg: `def k_neg(v)
  -(k_duration(v) ? v : k_arg(v, 'Int', 'Float'))
end`,
  k_pos: `def k_pos(v)
  k_arg(v, 'Int', 'Float')
end`,
  k_pad: `def k_pad(s, n, p, at_start)
  raise "String length limit (${MAX_STRING_LENGTH}) exceeded; raise the limit maxStringLength of the compiler to allow larger strings" if n > ${MAX_STRING_LENGTH}
  return s if p.empty?
  at_start ? s.rjust(n, p) : s.ljust(n, p)
end`,
  /* Ruby answers a Rational for an Integer base and a negative Integer
     exponent: `2 ** -1` is (1/2), where every other target says 0.5. A
     Rational compares equal to the Float, so only typeOf and formatting show
     it — typeOf said 'Tuple', having no case for one. */
  k_pow: `def k_pow(l, r)
  l = k_num(l)
  r = k_num(r)
  k_no_operator('^', l, r) unless k_pair(l, r) == 'Float'
  p_raise('schema', nil, 'a whole number is one a float holds, of at most 1024 bits') if Integer === l && Integer === r && r > 1 && l.abs > 1 && r * Math.log2(l.abs) > 1025
  p_raise('schema', nil, 'a negative number has no fractional power') if l < 0 && Float === r && r.finite? && r != r.floor
  p_raise('schema', nil, 'division by zero') if l == 0 && r < 0
  v = l ** r
  Rational === v ? v.to_f : k_whole(v)
end`,
  // Elo's `*` on a String is a length-bounded repeat; on the dynamic path the
  // operands are not statically typed, so route a String here rather than let
  // Ruby's unbounded `String#*` run. Everything else (numbers, durations) keeps
  // the native operator.
  // Applying a value that is not a Proc is a typed failure, not a NoMethodError.
  k_apply: `def k_apply(f, *args)
  p_raise('schema', nil, "expected Function, got #{f.nil? ? 'Null' : f.class}") unless Proc === f
  thread = Thread.current
  before = thread[:elo_running] || 0
  begin
    k_enter(thread, before)
    f.call(*args)
  rescue SystemStackError
    raise "${STACK_REFUSED}", cause: nil
  ensure
    thread[:elo_running] = before
  end
end`,
  // See kEnter in JavaScript. The count is of the thread: a host may call one
  // program on each of its threads.
  k_enter: `def k_enter(thread, before)
  raise "${RUN_REFUSED}" if before >= ${MAX_RUN_DEPTH}
  thread[:elo_running] = before + 1
end`,
  // See kRun in JavaScript.
  k_run: `def k_run(f)
  k_proc(f)
  ->(*args) { k_apply(f, *args) }
end`,
  // The product of two numbers. A whole number has no end in Ruby and two of
  // them multiply to twice their length, so the size is checked first, as
  // k_pow checks its own. Typed and dynamic: a type does not prove the value.
  k_times: `def k_times(l, r)
  p_raise('schema', nil, 'a whole number is one a float holds, of at most 1024 bits') if Integer === l && Integer === r && l.bit_length + r.bit_length > 1025
  k_whole(l * r)
end`,
  k_mul: `def k_mul(l, r)
  l = k_num(l)
  r = k_num(r)
  k_no_operator('*', l, r) if Array === l || Array === r
  return k_times(l, r) if k_pair(l, r) == 'Float'
  return k_str_mul(l, r) if String === l && Integer === r
  return k_str_mul(r, l) if String === r && Integer === l
  if k_duration(l) && Numeric === r
    k_finite(l.to_f * r)
    return r == r.to_i ? l * r.to_i : ActiveSupport::Duration.seconds(l.to_f * r)
  end
  return k_mul(r, l) if k_duration(r) && Numeric === l
  k_no_operator('*', l, r)
end`,
  // Elo's `%` is numeric modulo; Ruby's `String#%` is sprintf, so a String
  // operand on the dynamic path must be refused rather than formatted.
  // 32-bit operations. Integer === refuses true/false, for which Ruby's `^`
  // and `&` are boolean operators.
  k_u32: `def k_u32(a)
  k_refuse('Int', a) unless Integer === a
  a & 0xFFFFFFFF
end`,
  k_xor32: `def k_xor32(a, b)
  k_u32(a) ^ k_u32(b)
end`,
  k_and32: `def k_and32(a, b)
  k_u32(a) & k_u32(b)
end`,
  k_or32: `def k_or32(a, b)
  k_u32(a) | k_u32(b)
end`,
  k_shl32: `def k_shl32(a, n)
  (k_u32(a) << (k_u32(n) & 31)) & 0xFFFFFFFF
end`,
  k_shr32: `def k_shr32(a, n)
  k_u32(a) >> (k_u32(n) & 31)
end`,
  k_mul32: `def k_mul32(a, b)
  (k_u32(a) * k_u32(b)) & 0xFFFFFFFF
end`,
  k_chr: `def k_chr(n)
  k_refuse('Int', n) unless Integer === n
  p_raise('schema', nil, "expected a code point, got #{n}") if n < 0 || n > 0x10FFFF || (n >= 0xD800 && n <= 0xDFFF)
  n.chr(Encoding::UTF_8)
end`,
  k_data: `def k_data(v)
  return v unless String === v
  begin
    JSON.parse(v, symbolize_names: true)
  rescue JSON::ParserError
    raise p_err(".: invalid JSON: #{k_quote(v)}", 'schema', '.', nil)
  end
end`,
  k_mod: `def k_mod(l, r)
  l = k_num(l)
  r = k_num(r)
  k_no_operator('%', l, r) unless k_pair(l, r) == 'Float'
  p_raise('schema', nil, 'division by zero') if r == 0
  l % r
end`,
  k_round_to: `def k_round_to(x, n)
  f = 10.0 ** n
  return x unless (x * f).finite?
  f == 0 ? 0.0 : (x * f).round.fdiv(f)
end`,
  // Ruby's own error for a whole number of Infinity or NaN is not Elo's.
  k_finite: `def k_finite(x)
  p_raise('schema', nil, "expected a finite number, got #{x}") unless x.finite?
  x
end`,
  // The years a date is written in: see kOnCalendar in JavaScript.
  k_on_calendar: `def k_on_calendar(d)
  p_raise('schema', nil, 'a date is of the years 1 to 9999') unless d.year >= 1 && d.year <= 9999
  d
end`,
  k_sqrt: `def k_sqrt(x)
  x = k_num(x)
  k_refuse('Int or Float', x) unless Integer === x || Float === x
  p_raise('schema', nil, 'sqrt of a negative number') if x < 0
  Math.sqrt(x)
end`,
  // Subtracting two dates/datetimes yields a Rational number of days in Ruby,
  // not a duration. The typed implementations convert it, so the dynamic path
  // must too or the two disagree. Kept comment-free: helper bodies are inlined
  // onto one line, where a `#` would swallow the rest of the program.
  k_sub: `def k_sub(l, r)
  l = k_num(l)
  r = k_num(r)
  k = k_pair(l, r)
  return k_whole(l - r) if k == 'Float'
  return l - r if k == 'Duration'
  return k_seconds((l.to_datetime - r.to_datetime) * 86400) if k == 'DateTime'
  return k_on_calendar(k_day_or_hour(l, r) - k_shift(r)) if k_type_of(l) == 'DateTime' && k_duration(r)
  k_no_operator('-', l, r)
end`,
  // ActiveSupport shifts by one part after the other, as they were written: a year
  // from 29 February is the 28th, and two months more the 28th again. Months go
  // first, and at once.
  k_shift: `def k_shift(d)
  months = (d.parts[:years] || 0) * 12 + (d.parts[:months] || 0)
  return d if months == 0
  ActiveSupport::Duration.new(d.value, { months: months }.merge(d.parts.select { |unit, _| unit != :years && unit != :months }))
end`,
  // A Date moved by hours is a Datetime. Given a Date, ActiveSupport counts them
  // in the timezone of the machine, where an hour may be skipped.
  k_day_or_hour: `def k_day_or_hour(d, by)
  by.parts.keys.all? { |unit| [:years, :months, :weeks, :days].include?(unit) } ? d : k_at(d)
end`,
  // Elo's `+` on a Duration and a Date reads the same either way round, but
  // ActiveSupport only defines Date + Duration — `P1D + D2024-01-15` raised
  // "Date can't be coerced into Integer". The typed registrations swap the
  // operands for exactly this reason; `add:any,any` was a bare `+` and did
  // not, which is the shape CLAUDE.md warns about: a native operator on an
  // `any` operand reaching overloads Elo never asked for.
  k_add: `def k_add(l, r)
  l = k_num(l)
  r = k_num(r)
  k = k_pair(l, r)
  return k_cat(l, r) if k == 'String' || k == 'List'
  return k_whole(l + r) if k == 'Float'
  return l + r if k == 'Duration'
  return k_on_calendar(k_day_or_hour(l, r) + k_shift(r)) if k_type_of(l) == 'DateTime' && k_duration(r)
  return k_on_calendar(k_day_or_hour(r, l) + k_shift(l)) if k_duration(l) && k_type_of(r) == 'DateTime'
  k_no_operator('+', l, r)
end`,
  // Durations are tested first and by class: see the note at the top. With
  // `is_a?` and the Integer branch first, `P2D / 2` answered the Float
  // 86400.0 where the typed path and the other three targets answer P1D, so
  // typeOf said 'Float'. `Duration#/` already returns a Duration.
  k_div: `def k_div(l, r)
  l = k_num(l)
  r = k_num(r)
  p_raise('schema', nil, 'division by zero') if (Integer === r || Float === r) && r == 0 && (k_duration(l) || k_pair(l, r) == 'Float')
  return ActiveSupport::Duration.seconds(k_finite(l.to_f / r)) if k_duration(l) && Numeric === r
  return l.fdiv(r) if k_pair(l, r) == 'Float'
  k_no_operator('/', l, r)
end`,
  k_deep_merge: `def k_deep_merge(a, b, w = [0, 0])
  k_walk(w)
  k_down(w)
  begin
  return b unless a.is_a?(Hash) && b.is_a?(Hash)
  k_record(a)
  k_record(b)
  result = a.dup
  b.each { |k, v| result[k] = k_deep_merge(a[k], v, w) }
  result
  ensure
    w[1] -= 1
  end
end`,
  k_patch: `def k_patch(d, p, v)
  return v if p.empty?
  raise "${DEPTH_REFUSED}" if p.length > ${MAX_VALUE_DEPTH}
  seg = p[0]
  k_segment(seg)
  seg = seg.to_sym if String === seg
  rest = p[1..]
  next_default = rest.empty? ? nil : (Integer === rest[0] ? [] : {})
  if Integer === seg
    raise 'cannot patch array index on non-array' if !d.nil? && !d.is_a?(Array)
    raise "Array length limit (${MAX_STRING_LENGTH}) exceeded; raise the limit maxStringLength of the compiler to allow larger arrays" if p.sum { |x| Integer === x ? x : 0 } >= ${MAX_STRING_LENGTH}
    arr = d.is_a?(Array) ? d.dup : []
    arr[seg] = nil while arr.length <= seg
    existing = arr[seg]
    arr[seg] = k_patch(existing.nil? ? next_default : existing, rest, v)
    arr
  else
    raise 'cannot patch object key on array' if d.is_a?(Array)
    k_record(d) if d.is_a?(Hash)
    obj = d.is_a?(Hash) ? d.dup : {}
    existing = obj[seg]
    obj[seg] = k_patch(existing.nil? ? next_default : existing, rest, v)
    obj
  end
end`,
  // Data path navigation. One helper per form, and one that picks a form by
  // the runtime shape of the path, because `fetch(d, p)` tells its four forms
  // apart by the *type* of `p` and that type is not always known. These used
  // to be lambdas inlined at each of the four registrations; a bound that
  // lives in four copies is a bound three of them can lose.
  //
  // Ruby hashes built from Elo objects are symbol-keyed, so a string segment
  // is converted; there is no prototype chain behind `Hash#[]`, so no
  // meta-property a computed key could reach (see helper-region.unit.test.ts,
  // "Why JavaScript only").
  // A dig that is not the default one, the ready-made one and the given one:
  // see kDig, kAttributes and kGiven in JavaScript.
  k_dig: `def k_dig(o, k, dig)
  o.nil? ? nil : dig.call(o, k)
end`,
  // A key of a Hash, what answers dig (a Struct, an OpenStruct), and an
  // attribute of a record that says it has it, as ActiveRecord does. Not []
  // of anything: Method#[] and Proc#[] call.
  k_attributes: `def k_attributes(o, k)
  return k_field(o, k) if o.is_a?(Hash)
  return o.dig(k) if o.respond_to?(:dig) && !o.is_a?(Array)
  o.respond_to?(:has_attribute?) && o.has_attribute?(k) ? o[k] : nil
end`,
  k_given: `def k_given(c)
  raise ArgumentError, "This program was compiled with dig 'given': call it with a context that holds one, f.call(input, dig: ...)" unless c.is_a?(Hash) && c[:dig].respond_to?(:call)
  c[:dig]
end`,
  // A field of a record, and nil of anything else. A record is a Hash whose keys
  // are symbols: one whose keys are texts, as JSON.parse answers, would read as a
  // record without fields, so a field that is there as a text only is refused.
  // An absent field pays for the question, and one that is there does not.
  k_field: `def k_field(o, k)
  return nil unless o.is_a?(Hash)
  v = o[k]
  p_raise('schema', nil, '${TEXT_KEYS}') if v.nil? && !o.key?(k) && o.key?(k.to_s)
  v
end`,
  // The same for what takes the whole record. Its first key speaks for all, so
  // that asking does not read them. A Hash that reads by both is one of Rails.
  k_record: `def k_record(o)
  k, _ = o.first
  p_raise('schema', nil, '${TEXT_KEYS}') if String === k && !o.key?(k.to_sym)
  'Tuple'
end`,
  k_fetch: `def k_fetch(d, p, dig = nil)
  return nil unless p.is_a?(Array)
  p.reduce(d) { |cur, seg| break nil if cur.nil?; Integer === seg ? (cur.is_a?(Array) && seg >= 0 ? cur[seg] : nil) : (dig ? k_dig(cur, seg.is_a?(String) ? seg.to_sym : seg, dig) : k_field(cur, seg.is_a?(String) ? seg.to_sym : seg)) }
end`,
  k_fetch_object: `def k_fetch_object(d, ps, dig = nil)
  return nil unless ps.is_a?(Hash)
  ps.transform_values { |p| k_fetch(d, p, dig) }
end`,
  k_fetch_any: `def k_fetch_any(d, p, dig = nil)
  return k_fetch(d, [p], dig) if p.is_a?(String)
  return k_fetch(d, p, dig) if p.is_a?(Array)
  return k_fetch_object(d, p, dig) if p.is_a?(Hash)
  nil
end`,
  // `String(x)` converts; k_string renders, and renders a string quoted. The
  // typed `String:string` is the identity, so the dynamic path must be too.
  k_to_string: `def k_to_string(v)
  v.is_a?(String) ? v : k_string(v)
end`,
  k_union: `def k_union(a, b)
  ([a.first, b.first].min..[a.last, b.last].max)
end`,
  k_intersection: `def k_intersection(a, b)
  s = [a.first, b.first].max
  e = [a.last, b.last].min
  s >= e ? (s..s) : (s..e)
end`,
  // A parser is `(v, w)` and answers the value; see pFail in JavaScript.
  k_quote: `def k_quote(s) (s.length > 100 ? s[0, 100] + '...' : s).inspect end`,
  p_fail: `def p_fail(w, m, k = 'schema', l = nil)
  w[2] = { path: '', message: m, kind: k, label: l }
  nil
end`,
  p_under: `def p_under(w, k)
  w[2][:path] = ".#{k}#{w[2][:path]}"
  nil
end`,
  /* A failure carrying what a host branches on. Ruby cannot open a class here
     — these helpers are methods of the object of one program, and a class would
     be a constant of the host — so the readers are attached to the
     instance. */
  p_err: `def p_err(m, k, pa, l)
  e = StandardError.new(m)
  e.define_singleton_method(:kind) { k }
  e.define_singleton_method(:path) { pa }
  e.define_singleton_method(:label) { l }
  e
end`,
  // Under a dig, an object of the host has the fields the schema names, and no
  // others to look for: see pSchema in JavaScript.
  p_schema: `def p_schema(props, extras_mode, extras_parser = nil, dig = nil)
  known = {}
  props.each { |pr| known[pr[0]] = true }
  lambda do |v, w|
    return p_fail(w, "expected object, got #{v.nil? ? 'Null' : v.class}") unless v.is_a?(Hash) || (dig && k_type_of(v) == 'Unknown')
    o = {}
    props.each do |key, parser, optional|
      k_walk(w)
      x = dig ? k_dig(v, key, dig) : v[key]
      return p_fail(w, '${TEXT_KEYS}') if x.nil? && v.is_a?(Hash) && !v.key?(key) && v.key?(key.to_s)
      next if optional && x.nil?
      r = parser.call(x, w)
      if w[2]
        w[2][:kind] = 'missing' unless !x.nil? || (v.is_a?(Hash) && v.key?(key))
        return p_under(w, key)
      end
      o[key] = r
    end
    return o unless v.is_a?(Hash)
    if extras_mode == 'closed'
      v.each_key do |k|
        next if known.key?(k)
        p_fail(w, 'unexpected attribute')
        return p_under(w, k)
      end
    elsif extras_mode == 'typed' && !extras_parser.nil?
      v.each_key do |k|
        next if known.key?(k)
        k_walk(w)
        r = extras_parser.call(v[k], w)
        return p_under(w, k) if w[2]
        o[k] = r
      end
    end
    o
  end
end`,
  p_array: `def p_array(elem_parser)
  lambda do |v, w|
    return p_fail(w, "expected array, got #{v.nil? ? 'Null' : v.class}") unless v.is_a?(Array)
    a = []
    v.each_with_index do |e, i|
      k_walk(w)
      r = elem_parser.call(e, w)
      return p_under(w, i) if w[2]
      a << r
    end
    a
  end
end`,
  p_union: `def p_union(parsers)
  lambda do |v, w|
    parsers.each do |up|
      r = up.call(v, w)
      return r unless w[2]
      w[2] = nil
      k_walk(w)
    end
    p_fail(w, 'no union alternative matched')
  end
end`,
  p_subtype: `def p_subtype(base_parser, checks)
  lambda do |v, w|
    r = base_parser.call(v, w)
    return nil if w[2]
    checks.each do |message, label, fn|
      return p_fail(w, message, 'constraint', label) unless fn.call(r)
    end
    r
  end
end`,
  p_raise: `def p_raise(k, l, m)
  raise p_err(m, k, nil, l)
end`,
  p_any: `def p_any(v, w) v end`,
  p_null: `def p_null(v, w)
  return nil if v.nil?
  p_fail(w, "expected Null, got #{v.class}")
end`,
  p_string: `def p_string(v, w)
  return v if v.is_a?(String)
  p_fail(w, "expected String, got #{v.nil? ? 'Null' : v.class}")
end`,
  p_int: `def p_int(v, w)
  return k_whole(v) if Integer === v rescue nil
  return p_fail(w, 'a whole number is one a float holds, of at most 1024 bits') if Integer === v
  return k_int(v) if String === v rescue nil
  p_fail(w, "expected Int, got #{v.nil? ? 'Null' : v.is_a?(String) ? k_quote(v) : v.class}")
end`,
  p_bool: `def p_bool(v, w)
  return v if v == true || v == false
  return true if v == 'true'
  return false if v == 'false'
  p_fail(w, "expected Bool, got #{v.nil? ? 'Null' : v.is_a?(String) ? k_quote(v) : v.class}")
end`,
  p_datetime: `def p_datetime(v, w, tz)
  return k_datetime(v, tz) if Date === v || Time === v || String === v rescue nil
  p_fail(w, "expected Datetime, got #{v.nil? ? 'Null' : v.is_a?(String) ? 'invalid datetime ' + k_quote(v) : v.class}")
end`,
  p_datetime_in: `def p_datetime_in(tz)
  ->(v, w) { p_datetime(v, w, tz) }
end`,
  p_float: `def p_float(v, w)
  return v if Float === v
  return k_num(v) if Numeric === v
  return k_float(v) if v.is_a?(String) rescue nil
  p_fail(w, "expected Float, got #{v.nil? ? 'Null' : v.is_a?(String) ? k_quote(v) : v.class}")
end`,
  p_date_in: `def p_date_in(tz)
  ->(v, w) { p_date(v, w, tz) }
end`,
  p_date: `def p_date(v, w, tz)
  return k_date(v, tz) if Date === v || Time === v || String === v rescue nil
  p_fail(w, "expected Date (YYYY-MM-DD), got #{v.nil? ? 'Null' : v.is_a?(String) ? k_quote(v) : v.class}")
end`,
  // An interval stands for its length, as Duration(interval) does.
  p_duration: `def p_duration(v, w)
  return k_to_duration(v) if k_duration(v) || Range === v
  d = k_parse_duration(v)
  return d if d
  p_fail(w, "expected Duration (ISO 8601), got #{v.nil? ? 'Null' : v.is_a?(String) ? k_quote(v) : v.class}")
end`,
  p_data: `def p_data(v, w)
  if v.is_a?(String)
    begin
      return JSON.parse(v, symbolize_names: true)
    rescue
      return p_fail(w, "invalid JSON: #{k_quote(v)}")
    end
  end
  v
end`,
  // An empty string is truthy in Ruby, so the root path is asked for by name:
  // `path || '.'` would leave it empty on this target alone.
  p_read: `def p_read(parser, v)
  w = [0, 0, nil]
  r = parser.call(v, w)
  return r unless w[2]
  path = w[2][:path].empty? ? '.' : w[2][:path]
  raise p_err("#{path}: #{w[2][:message]}", w[2][:kind], path, w[2][:label])
end`,
  // A duration as text: see kIso in JavaScript.
  k_iso: `def k_iso(d)
  d = k_nominal(d)
  years = (d.parts[:years] || 0)
  months = (d.parts[:months] || 0)
  ms = ((d.to_f - (years * 365 + months * 30) * 86400) * 1000 + 0.5).floor
  sign = ms < 0 ? -1 : 1
  ms = ms.abs
  s = ms % 60000
  part = ->(n, unit) { n == 0 ? '' : "#{n}#{unit}" }
  day = part.call(years, 'Y') + part.call(months, 'M') + part.call(sign * (ms / 86400000), 'D')
  time = part.call(sign * (ms / 3600000 % 24), 'H') + part.call(sign * (ms / 60000 % 60), 'M') + part.call(sign * (s % 1000 == 0 ? s / 1000 : s / 1000.0), 'S')
  day.empty? && time.empty? ? 'PT0S' : 'P' + day + (time.empty? ? '' : 'T' + time)
end`,
  // Block forms: a replacement string would read \\' and \\\\ as back-references.
  // A number as text. A whole one has no fraction, whatever computed it: JavaScript
  // has one kind of number, and 10 / 2 is written 5 on every target.
  k_number: `def k_number(v)
  Float === v && v.abs < 1e15 && v == v.floor ? v.to_i.to_s : v.to_s
end`,
  k_string: `def k_string(v, w = [0, 0])
  k_walk(w)
  k_down(w)
  begin
  v = k_num(v)
  return 'null' if v.nil?
  return v ? 'true' : 'false' if v == true || v == false
  return k_number(v) if Numeric === v
  return k_iso(v) if k_duration(v)
  v = v.to_s if Symbol === v
  return "'" + v.gsub("\\\\") { "\\\\\\\\" }.gsub("'") { "\\\\'" } + "'" if v.is_a?(String)
  return v.strftime(v.strftime('%H%M%S') == '000000' ? 'D%Y-%m-%d' : 'D%Y-%m-%dT%H:%M:%S') if v.is_a?(Date) || v.is_a?(DateTime) || v.is_a?(Time)
  k_refuse('a value with a text form', v) unless v.is_a?(Array) || v.is_a?(Hash)
  parts = v.is_a?(Array) ? v.map { |e| k_string(e, w) } : v.map { |k, val| (k.to_s.match?(/\\A[a-zA-Z_][a-zA-Z0-9_]*\\z/) ? k.to_s : k_string(k.to_s, w)) + ': ' + k_string(val, w) }
  k_bounded(parts.sum { |part| part.length + 2 } + 2)
  v.is_a?(Array) ? '[' + parts.join(', ') + ']' : '{' + parts.join(', ') + '}'
  ensure
    w[1] -= 1
  end
end`,
});

/**
 * Python helper function snippets.
 * These are embedded in compiled Python output when needed.
 * Special entries starting with _ are import statements, not functions.
 */
const pyHelpers = (MAX_STRING_LENGTH: number, MAX_SEARCH_COST: number, SEARCH_REFUSED: string, MAX_VALUE_SIZE: number, WALK_REFUSED: string, MAX_VALUE_DEPTH: number, DEPTH_REFUSED: string, MAX_ANSWER_LENGTH: number, ANSWER_REFUSED: string, MAX_RUN_DEPTH: number, RUN_REFUSED: string): Record<string, string> => ({
  kFloat: `def kFloat(v):
    k = kTypeOf(v)
    if k in ('Int', 'Float'): return float(kNum(v))
    if k == 'String' and re.fullmatch('${SPACES}${DECIMAL}${SPACES}', v): return float(v)
    raise EloFailure('.: expected Float, got ' + (kQuote(v) if k == 'String' else k), 'schema', '.')`,
  kInt: `def kInt(v):
    k = kTypeOf(v)
    if k == 'Int': return v
    if k == 'Float' and math.isfinite(v): return int(v)
    if k == 'String' and re.fullmatch('${SPACES}${WHOLE}${SPACES}', v):
        if len(v.strip()) > 400: raise EloFailure('a whole number is one a float holds, of at most 1024 bits', 'schema')
        return kWhole(int(v.strip()))
    raise EloFailure('.: expected Int, got ' + (kQuote(v) if k == 'String' else k), 'schema', '.')`,
  kSegment: `def kSegment(seg):
    if isinstance(seg, str) or (kTypeOf(seg) == 'Int' and seg >= 0): return
    raise EloFailure('expected a field name or an index in a path, got ' + kTypeOf(seg), 'schema')`,
  kInterval: `def kInterval(v):
    if isinstance(v, EloInterval): return v
    kArg(v, 'Tuple')
    return kSpan(kArg(v.get('start'), 'DateTime'), kArg(v.get('end'), 'DateTime'))`,
  // An interval from its bounds, in order: see kSpan in JavaScript.
  kSpan: `def kSpan(s, e):
    if s > e: raise EloFailure('an interval cannot end before it starts', 'schema')
    return EloInterval(s, e)`,
  // Called before every search in a text: see MAX_SEARCH_COST.
  kSearch: `def kSearch(s, x):
    if (len(s) - len(x)) * len(x) > ${MAX_SEARCH_COST}: raise ValueError("${SEARCH_REFUSED}")`,
  kReplace: `def kReplace(s, a, b):
    kSearch(s, a)
    if a not in s: return s
    kBounded(len(s) - len(a) + len(b))
    return s.replace(a, b, 1)`,
  // Two strings, or two lists, as one: see kCat in JavaScript.
  kCat: `def kCat(l, r):
    kBounded(len(l) + len(r))
    return l + r`,
  kFlat: `def kFlat(a):
    kBounded(sum(len(x) if isinstance(x, list) else 1 for x in a))
    return [x for sub in a for x in (sub if isinstance(sub, list) else [sub])]`,
  kReplaceAll: `def kReplaceAll(s, a, b):
    kSearch(s, a)
    kBounded(len(s) + s.count(a) * (len(b) - len(a)))
    return s.replace(a, b)`,
  kJoin: `def kJoin(a, sep):
    parts = ['' if x is None else kToString(kArg(x, 'String', 'Int', 'Float', 'Bool')) for x in a]
    kBounded(functools.reduce(lambda n, x: n + len(x), parts, len(sep) * max(0, len(a) - 1)))
    return sep.join(parts)`,
  kBounded: `def kBounded(n):
    if n > ${MAX_STRING_LENGTH}: raise ValueError("String length limit (${MAX_STRING_LENGTH}) exceeded; raise the limit maxStringLength of the compiler to allow larger strings")`,
  kContains: `def kContains(s, x):
    if isinstance(s, list): return (lambda w: any(kEq(y, x, w) for y in s))([0, 0])
    kSearch(s, kArg(x, 'String'))
    return x in s`,
  kAvg: `def kAvg(a):
    return None if len(a) == 0 else kDiv(kSum(a, 0), len(a))`,
  // Texts, or lists, are put together once: see kSum in JavaScript.
  kSum: `def kSum(a, init):
    for kind in (str, list):
        if isinstance(init, kind) and all(isinstance(x, kind) for x in a):
            kBounded(len(init) + sum(len(x) for x in a))
            return init + ''.join(a) if kind is str else init + [y for x in a for y in x]
    return functools.reduce(kAdd, a, init)`,
  kMax: `def kMax(a):
    return functools.reduce(kMax2, a) if len(a) > 0 else None`,
  kMin: `def kMin(a):
    return functools.reduce(kMin2, a) if len(a) > 0 else None`,
  kMax2: `def kMax2(a, b):
    return b if kLt(a, b) else a`,
  kMin2: `def kMin2(a, b):
    return b if kLt(b, a) else a`,
  // The keys are held to one comparable kind in one pass, and Python orders
  // them then. A list of one is never compared, and never was.
  kSortBy: `def kSortBy(a, f):
    keyed = [(kNum(f(x)), x) for x in a]
    if len(keyed) > 1:
        for k in keyed: kOrdered(keyed[0][0], k[0])
    return [x[1] for x in sorted(keyed, key=lambda x: x[0])]`,
  kSort: `def kSort(a):
    return kSortBy(a, lambda x: x)`,
  kCmp: `def kCmp(l, r):
    return -1 if kLt(l, r) else 1 if kLt(r, l) else 0`,
  kGte: `def kGte(l, r):
    kOrdered(l, r)
    return kNum(l) >= kNum(r)`,
  kLte: `def kLte(l, r):
    kOrdered(l, r)
    return kNum(l) <= kNum(r)`,
  kGt: `def kGt(l, r):
    kOrdered(l, r)
    return kNum(l) > kNum(r)`,
  kLt: `def kLt(l, r):
    kOrdered(l, r)
    return kNum(l) < kNum(r)`,
  kOrdered: `def kOrdered(l, r):
    if kPair(l, r) in ('Float', 'String', 'DateTime', 'Duration'): return
    raise EloFailure('expected two comparable values, got ' + kTypeOf(l) + ' and ' + kTypeOf(r), 'schema')`,
  kPair: `def kPair(l, r):
    a = kTypeOf(l)
    b = kTypeOf(r)
    if a == 'Int': a = 'Float'
    if b == 'Int': b = 'Float'
    return a if a == b else None`,
  kNoOperator: `def kNoOperator(op, l, r):
    raise EloFailure(kTypeOf(l) + ' ' + op + ' ' + kTypeOf(r) + ' is not an Elo operation', 'schema')`,
  kRefuse: `def kRefuse(expected, v):
    raise EloFailure('expected ' + expected + ', got ' + kTypeOf(v), 'schema')`,
  // A decimal is what a database driver hands the host for a numeric column.
  // It is a Float to Elo, and Python refuses to add one to a float: every
  // helper that computes takes the float of it first.
  // A whole number is one a float holds: see k_whole in Ruby.
  kWhole: `def kWhole(n):
    if not isinstance(n, int) or n.bit_length() < 1024: return n
    if n.bit_length() > 1024 or abs(n) > ((1 << 53) - 1) << 971: raise EloFailure('a whole number is one a float holds, of at most 1024 bits', 'schema')
    return n`,
  kPlus: `def kPlus(l, r):
    return kWhole(l + r)`,
  kMinus: `def kMinus(l, r):
    return kWhole(l - r)`,
  // What the host hands in, as the value of Elo it is: a Decimal is the Float
  // it says, and a date (what a driver gives for a date column) is that day.
  // A datetime that has an offset and that nothing coerced is refused: see
  // kCalendar in JavaScript.
  kNum: `def kNum(v):
    if type(v) is _dt.date: return _dt.datetime(v.year, v.month, v.day)
    if isinstance(v, _dt.datetime) and v.tzinfo is not None:
        if v.utcoffset(): raise EloFailure('expected a date without a timezone, got one at ' + str(v)[-6:] + ': read it with Datetime(...), Date(...) or a schema', 'schema')
        return v.replace(tzinfo=None)
    return float(v) if isinstance(v, _Decimal) else kWhole(v)`,
  // UTC is asked of datetime: where the system has no database of timezones,
  // zoneinfo does not know it. 'local' is the timezone of the host, which
  // astimezone takes when it is given none.
  kZone: `def kZone(tz):
    if tz == 'local': return None
    from zoneinfo import ZoneInfo
    return _dt.timezone.utc if tz == 'UTC' else ZoneInfo(tz)`,
  // The calendar date a datetime with an offset reads as in the timezone of
  // the program. One without is a calendar date already.
  kWall: `def kWall(v, tz):
    if not isinstance(v, _dt.datetime) or v.tzinfo is None: return kNum(v)
    try: return v.astimezone(kZone(tz)).replace(tzinfo=None, fold=0)
    except (OverflowError, ValueError): raise EloFailure('a date is of the years 1 to 9999', 'schema')`,
  kNow: `def kNow(tz):
    return kWall(_dt.datetime.now(_dt.timezone.utc), tz)`,
  kToday: `def kToday(tz):
    return kNow(tz).replace(hour=0, minute=0, second=0, microsecond=0)`,
  kArg: `def kArg(v, *kinds):
    v = kNum(v)
    k = kTypeOf(v)
    if k in kinds: return v
    if k == 'Float' and 'Int' in kinds and v.is_integer(): return int(v)
    kRefuse(' or '.join(kinds), v)`,
  kStrMul: `def kStrMul(s, n):
    if n <= 0 or s == "": return ""
    if len(s) * n > ${MAX_STRING_LENGTH}: raise ValueError("String length limit (${MAX_STRING_LENGTH}) exceeded; raise the limit maxStringLength of the compiler to allow larger strings")
    return s * n`,
  kPad: `def kPad(s, n, p, at_start):
    if n > ${MAX_STRING_LENGTH}: raise ValueError("String length limit (${MAX_STRING_LENGTH}) exceeded; raise the limit maxStringLength of the compiler to allow larger strings")
    missing = n - len(s)
    if missing <= 0 or p == '': return s
    fill = (p * (missing // len(p) + 1))[0:missing]
    return fill + s if at_start else s + fill`,
  _import_math: `import math`,
  _import_functools: `import functools`,
  _import_datetime: `import datetime as _dt`,
  _import_re: `import re`,
  _import_types: `import types as _types`,
  _import_decimal: `from decimal import Decimal as _Decimal`,
  _import_collections: `from collections import namedtuple`,
  _EloInterval: `EloInterval = namedtuple('EloInterval', ['start', 'end'])`,
  // A duration keeps its year and month components apart from its time
  // component, because they are not a number of milliseconds: a month is a
  // calendar month, so `date + P1M` lands on the same day-of-month of the next
  // month whatever that month's length. Folding them into milliseconds made
  // Python add thirty days per month, where JavaScript, Ruby and SQL all did
  // calendar arithmetic.
  //
  // `to_ms` remains, for the comparisons and the in_* conversions, which need a
  // total order. It uses the same nominal lengths as the other targets — 365
  // days for a year, 30 for a month — so `P1Y != P12M` there, as on JavaScript.
  //
  // Scaling (`scale`, `divide`, `negate`) collapses to milliseconds, which is
  // what the JavaScript target does too: `Duration.fromMillis(l.toMillis() * r)`
  // has no month left either. Ruby keeps the month, so `date + P1M * 2` already
  // differs between those two; that divergence is its own defect, not this one.
  _elo_duration: `class EloDuration:
    __slots__ = ('_ms', '_years', '_months')
    def __init__(self, ms, years=0, months=0):
        self._ms = ms
        self._years = years
        self._months = months
    @staticmethod
    def from_iso(s):
        m = re.fullmatch('${DURATION}', s) if isinstance(s, str) else None
        if not m: raise EloFailure('.: expected Duration (ISO 8601), got ' + (kQuote(s) if isinstance(s, str) else kTypeOf(s)), 'schema', '.')
        yrs = int(m.group(1) or 0)
        mos = int(m.group(2) or 0)
        wks = int(m.group(3) or 0)
        dys = int(m.group(4) or 0)
        hrs = int(m.group(5) or 0)
        mns = int(m.group(6) or 0)
        scs = float(m.group(7) or 0)
        total_days = wks * 7 + dys
        return EloDuration(((total_days * 24 + hrs) * 60 + mns) * 60000 + scs * 1000, yrs, mos)
    @staticmethod
    def from_timedelta(td):
        return EloDuration(td.total_seconds() * 1000)
    def to_ms(self): return self._ms + (self._years * 365 + self._months * 30) * 86400000
    def time_ms(self): return self._ms
    def calendar_months(self): return self._years * 12 + self._months
    def plus(self, other):
        if isinstance(other, EloDuration): return EloDuration(self._ms + other._ms, self._years + other._years, self._months + other._months)
        if isinstance(other, _dt.datetime): return _elo_dt_plus(other, self)
        raise Exception('Cannot add duration to ' + type(other).__name__)
    def minus(self, other):
        if isinstance(other, EloDuration): return EloDuration(self._ms - other._ms, self._years - other._years, self._months - other._months)
        raise Exception('Cannot subtract ' + type(other).__name__ + ' from duration')
    def scale(self, n):
        # An integer scales each component, so P1M * 2 is two calendar months.
        # A non-integer cannot — half a calendar month is not a thing — so it
        # collapses to the nominal length, which is what division gives.
        kFinite(self.to_ms() * kFinite(n))
        if float(n).is_integer(): return EloDuration(self._ms * n, self._years * int(n), self._months * int(n))
        return EloDuration(self.to_ms() * n)
    def divide(self, n): return EloDuration(kFinite(self.to_ms() / n))
    def negate(self): return EloDuration(-self._ms, -self._years, -self._months)
    def __eq__(self, other): return isinstance(other, EloDuration) and self.to_ms() == other.to_ms()
    def __ne__(self, other): return not self.__eq__(other)
    def __lt__(self, other): return self.to_ms() < other.to_ms()
    def __le__(self, other): return self.to_ms() <= other.to_ms()
    def __gt__(self, other): return self.to_ms() > other.to_ms()
    def __ge__(self, other): return self.to_ms() >= other.to_ms()
    def __repr__(self): return f'EloDuration({self._years}Y{self._months}M{self._ms}ms)'
    def in_seconds(self): return self.to_ms() / 1000.0
    def in_minutes(self): return self.to_ms() / 60000.0
    def in_hours(self): return self.to_ms() / 3600000.0
    def in_days(self): return self.to_ms() / 86400000.0
    def in_weeks(self): return self.to_ms() / 604800000.0
    def in_months(self): return self.to_ms() / (30.4375 * 86400000.0)
    def in_quarters(self): return self.to_ms() / (91.3125 * 86400000.0)
    def in_years(self): return self.to_ms() / (365.25 * 86400000.0)`,
  _elo_dt_helpers: `def _elo_shift_months(dt, n):
    if not n: return dt
    import calendar
    m = dt.month - 1 + n
    y = dt.year + m // 12
    m = m % 12 + 1
    return dt.replace(year=y, month=m, day=min(dt.day, calendar.monthrange(y, m)[1]))
def _elo_dt_plus(dt, dur):
    from datetime import timedelta
    try: return _elo_shift_months(dt, dur.calendar_months()) + timedelta(milliseconds=dur.time_ms())
    except (OverflowError, ValueError): raise EloFailure('a date is of the years 1 to 9999', 'schema')
def _elo_dt_minus_dur(dt, dur):
    from datetime import timedelta
    try: return _elo_shift_months(dt, -dur.calendar_months()) - timedelta(milliseconds=dur.time_ms())
    except (OverflowError, ValueError): raise EloFailure('a date is of the years 1 to 9999', 'schema')
def _elo_dt_diff(a, b):
    diff = a - b
    return EloDuration(diff.total_seconds() * 1000)
def _elo_dt(y, mo, d, h=0, mi=0, s=0, us=0):
    return _dt.datetime(y, mo, d, h, mi, s, us)
def _elo_start_of_day(dt):
    return dt.replace(hour=0, minute=0, second=0, microsecond=0)
def _elo_end_of_day(dt):
    return dt.replace(hour=23, minute=59, second=59, microsecond=999000)
def _elo_start_of_week(dt):
    d = dt - _dt.timedelta(days=dt.weekday())
    return d.replace(hour=0, minute=0, second=0, microsecond=0)
def _elo_end_of_week(dt):
    d = dt + _dt.timedelta(days=6 - dt.weekday())
    return d.replace(hour=23, minute=59, second=59, microsecond=999000)
def _elo_start_of_month(dt):
    return dt.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
def _elo_end_of_month(dt):
    import calendar
    last_day = calendar.monthrange(dt.year, dt.month)[1]
    return dt.replace(day=last_day, hour=23, minute=59, second=59, microsecond=999000)
def _elo_start_of_quarter(dt):
    qm = ((dt.month - 1) // 3) * 3 + 1
    return dt.replace(month=qm, day=1, hour=0, minute=0, second=0, microsecond=0)
def _elo_end_of_quarter(dt):
    import calendar
    qm = ((dt.month - 1) // 3) * 3 + 3
    last_day = calendar.monthrange(dt.year, qm)[1]
    return dt.replace(month=qm, day=last_day, hour=23, minute=59, second=59, microsecond=999000)
def _elo_start_of_year(dt):
    return dt.replace(month=1, day=1, hour=0, minute=0, second=0, microsecond=0)
def _elo_end_of_year(dt):
    return dt.replace(month=12, day=31, hour=23, minute=59, second=59, microsecond=999000)`,
  // The message is a thunk: it is read when the assertion fails, as on the
  // other targets, so a message that is not a text fails only then.
  kAssert: `def kAssert(cond, msg=None):
    if not cond: raise Exception("Assertion failed" if msg is None else msg())
    return True`,
  kFail: `def kFail(msg):
    raise Exception(msg)`,
  kAssertFails: `def kAssertFails(fn):
    try:
        fn()
        raise Exception("Expected function to fail but it did not")
    except Exception as e:
        if str(e) == "Expected function to fail but it did not": raise
        return True`,
  // Called for every value a walk reads: see kEq, kString, kDeepMerge.
  // Called by a walk that calls itself, once per level: see kDown in JavaScript.
  kDown: `def kDown(w):
    w[1] += 1
    if w[1] > ${MAX_VALUE_DEPTH}: raise ValueError("${DEPTH_REFUSED}")`,
  kWalk: `def kWalk(w):
    if w is None: w = [0, 0]
    w[0] += 1
    if w[0] > ${MAX_VALUE_SIZE}: raise ValueError("${WALK_REFUSED}")
    return w`,
  // What two values that kEq holds equal have in common: see kKey in
  // JavaScript. A tuple is looked up by what it holds, and 1 and 1.0 are one
  // key to Python already; True is not 1, so the kind is in the key.
  kKey: `def kKey(x, w):
    kWalk(w)
    kDown(w)
    try:
        x = kNum(x)
        k = kTypeOf(x)
        if k == 'List': return (k, tuple(kKey(e, w) for e in x))
        if k == 'Tuple': return (k, tuple(sorted(((str(key), kKey(x[key], w)) for key in x), key=lambda pair: pair[0])))
        if k == 'Int': return ('Float', x)
        if k == 'Float': return (k, x) if x == x else (k,)
        if k in ('Null', 'Bool', 'String'): return (k, x)
        if k == 'Duration': return (k, x.to_ms())
        try:
            hash(x)
            return (k, x)
        except TypeError:
            return (k,)
    finally: w[1] -= 1`,
  // What a program answers, read as its host will write it: see kResult in
  // JavaScript.
  kResult: `def kResult(v, tz=None):
    w = kWalk(None)
    todo = [(v, 1)]
    text = 0
    while todo:
        x, d = todo.pop()
        if d > ${MAX_VALUE_DEPTH}: raise ValueError("${DEPTH_REFUSED}")
        if isinstance(x, str): text += len(x)
        elif isinstance(x, int):
            if x.bit_length() > 1024: raise ValueError("The answer of a program holds a whole number of more than 1024 bits, which no float holds and a host cannot write as a number: it is refused")
            text += x.bit_length() // 3
        elif isinstance(x, _types.FunctionType): raise Exception("The answer of a program holds a function where the program was not known to answer one, or inside a record or a list: what its host would do with it is not checked, so it is refused")
        elif isinstance(x, list):
            for e in x:
                kWalk(w)
                todo.append((e, d + 1))
        elif isinstance(x, dict):
            for k in x:
                kWalk(w)
                text += len(str(k))
                todo.append((x[k], d + 1))
        if text > ${MAX_ANSWER_LENGTH}: raise ValueError("${ANSWER_REFUSED}")
    return v if tz is None else kLeave(v, tz, {})`,
  // A program that is a function: see kAnswers in JavaScript.
  kAnswers: `def kAnswers(f, tz, n=1):
    def answer(*args):
        r = f(*args)
        return kAnswers(r, tz, n - 1) if n > 1 else kResult(r, tz)
    return answer`,
  // A date of the answer, as the instant it is in the timezone of the program:
  // see kLeave in JavaScript.
  kLeave: `def kLeave(v, tz, seen):
    if isinstance(v, _dt.datetime): return v if v.tzinfo is not None else kInstant(v, tz)
    if not isinstance(v, (list, dict, EloInterval)): return v
    if id(v) in seen: return seen[id(v)]
    out = v
    if isinstance(v, EloInterval): out = EloInterval(kLeave(v.start, tz, seen), kLeave(v.end, tz, seen))
    elif isinstance(v, list):
        every = [kLeave(x, tz, seen) for x in v]
        if any(x is not y for x, y in zip(every, v)): out = every
    else:
        every = {k: kLeave(x, tz, seen) for k, x in v.items()}
        if any(x is not v[k] for k, x in every.items()): out = every
    seen[id(v)] = out
    return out`,
  // Read back from UTC, an hour the clocks skip is the one after. The first and
  // the last day of time have no such instant everywhere, and keep their hour.
  // An hour the clocks repeat is the second one, one they skip the one after.
  kInstant: `def kInstant(v, tz):
    zone = kZone(tz)
    try: return max(v.replace(tzinfo=zone, fold=f).astimezone(_dt.timezone.utc) for f in (0, 1)).astimezone(zone)
    except (OverflowError, ValueError): return v.replace(tzinfo=zone or _dt.timezone.utc)`,
  kUnique: `def kUnique(a):
    seen = {}
    out = []
    w = [0, 0]
    for x in a:
        key = kKey(x, w)
        found = seen.get(key)
        if found is None: seen[key] = [x]
        elif any(kEq(x, y, w) for y in found): continue
        else: found.append(x)
        out.append(x)
    return out`,
  kEq: `def kEq(l, r, w=None):
    w = kWalk(w)
    kDown(w)
    try:
        k = kPair(l, r)
        if k is None: return False
        if k == 'List': return len(l) == len(r) and all(kEq(a, b, w) for a, b in zip(l, r))
        if k == 'Tuple': return set(l.keys()) == set(r.keys()) and all(kEq(l[x], r[x], w) for x in l)
        return kNum(l) == kNum(r)
    finally: w[1] -= 1`,
  kNeq: `def kNeq(l, r):
    return not kEq(l, r)`,
  kUnion: `def kUnion(a, b):
    return EloInterval(min(a.start, b.start), max(a.end, b.end))`,
  kIntersection: `def kIntersection(a, b):
    s = max(a.start, b.start)
    e = min(a.end, b.end)
    return EloInterval(s, s) if s >= e else EloInterval(s, e)`,
  kTypeOf: `def kTypeOf(v):
    if v is None: return 'Null'
    if isinstance(v, bool): return 'Bool'
    if isinstance(v, int): return 'Int'
    if isinstance(v, (float, _Decimal)): return 'Float'
    if isinstance(v, str): return 'String'
    if isinstance(v, list): return 'List'
    if isinstance(v, dict): return 'Tuple'
    if isinstance(v, EloDuration): return 'Duration'
    if isinstance(v, _dt.date): return 'DateTime'
    if isinstance(v, EloInterval): return 'Interval'
    if isinstance(v, _types.FunctionType): return 'Function'
    return 'Unknown'`,
  kFetch: `def kFetch(data, path, dig=None):
    # A path that is not a list of segments has nothing to walk; without this
    # the loop raised TypeError from ordinary Elo source, which the security
    # page promises cannot happen. See kFetchAny.
    if not isinstance(path, list): return None
    current = data
    for segment in path:
        if current is None: return None
        if isinstance(segment, bool) or not isinstance(segment, (int, str)): return None
        if isinstance(segment, int):
            if not isinstance(current, list) or segment < 0: return None
            if segment >= len(current): return None
            current = current[segment]
        else:
            current = kMember(current, segment, dig)
    return current`,
  kFetchObject: `def kFetchObject(data, paths, dig=None):
    return {key: kFetch(data, paths[key], dig) for key in paths}`,
  // `fetch(d, p)` has four forms told apart by the type of `p`. With the type
  // unknown, the shape of the value has to tell them apart instead.
  kFetchAny: `def kFetchAny(data, path, dig=None):
    if isinstance(path, str): return kFetch(data, [path], dig)
    if isinstance(path, list): return kFetch(data, path, dig)
    if isinstance(path, dict): return kFetchObject(data, path, dig)
    return None`,
  // `String(x)` converts; kString renders, and renders a string quoted. The
  // typed `String:string` is the identity, so the dynamic path must be too.
  kToString: `def kToString(v):
    return v if isinstance(v, str) else kString(v)`,
  kPatch: `def kPatch(data, path, value):
    if len(path) == 0: return value
    if len(path) > ${MAX_VALUE_DEPTH}: raise ValueError("${DEPTH_REFUSED}")
    seg = path[0]
    kSegment(seg)
    rest = path[1:]
    next_default = None if len(rest) == 0 else ([] if isinstance(rest[0], int) else {})
    if isinstance(seg, int):
        if data is not None and not isinstance(data, list): raise Exception('cannot patch array index on non-array')
        if sum(x for x in path if isinstance(x, int)) >= ${MAX_STRING_LENGTH}: raise Exception("Array length limit (${MAX_STRING_LENGTH}) exceeded; raise the limit maxStringLength of the compiler to allow larger arrays")
        arr = list(data) if isinstance(data, list) else []
        while len(arr) <= seg: arr.append(None)
        existing = arr[seg]
        arr[seg] = kPatch(next_default if existing is None else existing, rest, value)
        return arr
    else:
        if isinstance(data, list): raise Exception('cannot patch object key on array')
        obj = dict(data) if isinstance(data, dict) else {}
        existing = obj.get(seg)
        obj[seg] = kPatch(next_default if existing is None else existing, rest, value)
        return obj`,
  kDeepMerge: `def kDeepMerge(a, b, w=None):
    w = kWalk(w)
    kDown(w)
    try:
        if not isinstance(a, dict) or not isinstance(b, dict): return b
        result = dict(a)
        for key in b:
            result[key] = kDeepMerge(a.get(key), b[key], w)
        return result
    finally: w[1] -= 1`,
  kFirst: `def kFirst(arr):
    return arr[0] if len(arr) > 0 else None`,
  kLast: `def kLast(arr):
    return arr[-1] if len(arr) > 0 else None`,
  // Only a dict has fields; anything else reads as None, as on JavaScript.
  // A dig that is not the default one, the ready-made one and the given one:
  // see kDig, kAttributes and kGiven in JavaScript.
  kDig: `def kDig(o, k, dig):
    return None if o is None else dig(o, k)`,
  // A key of a dict, or an attribute of an object that is not callable and
  // whose name does not start with an underscore.
  kAttributes: `def kAttributes(o, k):
    if isinstance(o, dict): return o.get(k)
    if k.startswith('_'): return None
    x = getattr(o, k, None)
    return None if callable(x) else x`,
  kGiven: `def kGiven(c):
    if not isinstance(c, dict) or not callable(c.get('dig')): raise TypeError("This program was compiled with dig 'given': call it with a context that holds one, f(input, {'dig': ...})")
    return c['dig']`,
  kMember: `def kMember(o, k, dig=None):
    if dig: return kDig(o, k, dig)
    return o.get(k) if isinstance(o, dict) else None`,
  kAt: `def kAt(arr, idx):
    if idx < 0 or idx >= len(arr): return None
    return arr[idx]`,
  kIndexOf: `def kIndexOf(s, sub):
    kSearch(s, sub)
    idx = s.find(sub)
    return None if idx == -1 else idx`,
  kTruthy: `def kTruthy(v):
    return v is not None and v is not False`,
  kSplit: `def kSplit(s, sep):
    kSearch(s, sep)
    if s == '': return []
    if sep == '': return list(s)
    return s.split(sep)`,
  // The fields of an extract template, or None: see kExtract in JavaScript.
  kExtract: `def kExtract(s, seps):
    if not isinstance(s, str): return None
    for sep in seps: kSearch(s, sep)
    pos = s.find(seps[0])
    if pos < 0: return None
    pos += len(seps[0])
    out = []
    for i in range(1, len(seps)):
        if i == len(seps) - 1 and seps[i] == '':
            out.append(s[pos:])
            break
        at = s.find(seps[i], pos)
        if at < 0: return None
        out.append(s[pos:at])
        pos = at + len(seps[i])
    return out`,
  // JSON as every other target reads it: json.loads alone also accepts NaN and
  // Infinity, which are not JSON.
  kJson: `def kJson(v):
    import json
    return json.loads(v, parse_constant=kNotJson)`,
  kNotJson: `def kNotJson(v):
    raise ValueError('not JSON: ' + v)`,
  kData: `def kData(v):
    if v is None: return None
    if isinstance(v, str):
        try: return kJson(v)
        except (ValueError, RecursionError): raise EloFailure('.: invalid JSON: ' + kQuote(v), 'schema', '.')
    return v`,
  // A number as text: see k_number in Ruby.
  kNumber: `def kNumber(v):
    return str(int(v)) if isinstance(v, float) and abs(v) < 1e15 and v == int(v) else str(v)`,
  kString: `def kString(v, w=None):
    w = kWalk(w)
    kDown(w)
    try:
        v = kNum(v)
        if v is None: return 'null'
        if isinstance(v, bool): return 'true' if v else 'false'
        if isinstance(v, (int, float)): return kNumber(v)
        if isinstance(v, str): return "'" + v.replace("\\\\", "\\\\\\\\").replace("'", "\\\\'") + "'"
        if isinstance(v, EloDuration): return _elo_dur_to_iso(v)
        if isinstance(v, _dt.datetime):
            if v.hour == 0 and v.minute == 0 and v.second == 0: return 'D' + v.isoformat()[:10]
            return 'D' + v.isoformat()[:19]
        if not isinstance(v, (list, dict)): kRefuse('a value with a text form', v)
        parts = [kString(e, w) for e in v] if isinstance(v, list) else [(k if re.fullmatch('[a-zA-Z_][a-zA-Z0-9_]*', k) else kString(k, w)) + ': ' + kString(v[k], w) for k in v]
        kBounded(sum(len(part) + 2 for part in parts) + 2)
        return '[' + ', '.join(parts) + ']' if isinstance(v, list) else '{' + ', '.join(parts) + '}'
    finally: w[1] -= 1`,
  // A duration as text: see kIso in JavaScript.
  _elo_dur_to_iso: `def _elo_dur_to_iso(d):
    ms = int((d.time_ms() + 0.5) // 1)
    sign = -1 if ms < 0 else 1
    ms = abs(ms)
    s = ms % 60000
    part = lambda n, unit: '' if n == 0 else str(n) + unit
    day = part(d._years, 'Y') + part(d._months, 'M') + part(sign * (ms // 86400000), 'D')
    time = part(sign * (ms // 3600000 % 24), 'H') + part(sign * (ms // 60000 % 60), 'M') + part(sign * (s // 1000 if s % 1000 == 0 else s / 1000), 'S')
    return 'PT0S' if day + time == '' else 'P' + day + ('T' + time if time else '')`,
  kAdd: `def kAdd(l, r):
    l = kNum(l)
    r = kNum(r)
    k = kPair(l, r)
    if k in ('String', 'List'): return kCat(l, r)
    if k == 'Float': return kWhole(l + r)
    if k == 'Duration': return l.plus(r)
    if isinstance(l, _dt.datetime) and isinstance(r, EloDuration): return _elo_dt_plus(l, r)
    if isinstance(l, EloDuration) and isinstance(r, _dt.datetime): return _elo_dt_plus(r, l)
    kNoOperator('+', l, r)`,
  kSub: `def kSub(l, r):
    l = kNum(l)
    r = kNum(r)
    k = kPair(l, r)
    if k == 'Float': return kWhole(l - r)
    if k == 'Duration': return l.minus(r)
    if k == 'DateTime': return _elo_dt_diff(l, r)
    if isinstance(l, _dt.datetime) and isinstance(r, EloDuration): return _elo_dt_minus_dur(l, r)
    kNoOperator('-', l, r)`,
  // Applying a value that is not an Elo function is a typed failure. `callable`
  // is too wide: it accepts a host class or a bound method of a host object.
  kApply: `def kApply(f, *args):
  if not isinstance(f, _types.FunctionType):
    raise EloFailure('expected Function, got ' + ('Null' if f is None else type(f).__name__), 'schema')
  before = _running.count
  try:
    kEnter(before)
    return f(*args)
  except RecursionError: raise Exception("${STACK_REFUSED}") from None
  finally: _running.count = before`,
  // See kEnter in JavaScript. The count is of the thread: the prelude is one
  // module for every program of the host.
  _import_threading: `import threading as _threading`,
  _Running: `class _Running(_threading.local):
    count = 0`,
  _running: `_running = _Running()`,
  kEnter: `def kEnter(before):
  if before >= ${MAX_RUN_DEPTH}: raise Exception("${RUN_REFUSED}")
  _running.count = before + 1`,
  // See kRun in JavaScript.
  kRun: `def kRun(f):
  kFn(f)
  return lambda *args: kApply(f, *args)`,
  // A list function's block must be a function: anything else is a typed failure.
  kFn: `def kFn(f):
  if not isinstance(f, _types.FunctionType):
    raise EloFailure('expected Function, got ' + ('Null' if f is None else type(f).__name__), 'schema')
  return f`,
  // Each argument is written once: a substring nested in an index is no longer
  // written twice per level.
  kSubstring: `def kSubstring(s, a, n):
    start = max(0, a)
    return s[start:max(start, a + n)]`,
  // The product of two numbers: see k_times in Ruby.
  kTimes: `def kTimes(l, r):
    if isinstance(l, int) and isinstance(r, int) and l.bit_length() + r.bit_length() > 1025: raise EloFailure('a whole number is one a float holds, of at most 1024 bits', 'schema')
    return kWhole(l * r)`,
  kMul: `def kMul(l, r):
    l = kNum(l)
    r = kNum(r)
    if isinstance(l, list) or isinstance(r, list): kNoOperator('*', l, r)
    if kPair(l, r) == 'Float': return kTimes(l, r)
    a = kTypeOf(l)
    b = kTypeOf(r)
    if a == 'String' and b == 'Int': return kStrMul(l, r)
    if b == 'String' and a == 'Int': return kStrMul(r, l)
    if a == 'Duration' and b in ('Int', 'Float'): return l.scale(r)
    if b == 'Duration' and a in ('Int', 'Float'): return r.scale(l)
    kNoOperator('*', l, r)`,
  kRound: `def kRound(x):
    kFinite(x)
    return math.floor(x + 0.5) if x >= 0 else math.ceil(x - 0.5)`,
  kRoundTo: `def kRoundTo(x, n):
    f = 10.0 ** n if n <= 308 else math.inf
    if not math.isfinite(x * f): return x
    return 0.0 if f == 0 else kRound(x * f) / f`,
  // Infinity, NaN and a whole number past the floats raise Python's own
  // errors in floor, in int and in a timedelta.
  kFinite: `def kFinite(x):
    try: ok = math.isfinite(x)
    except OverflowError: ok = False
    if not ok: raise EloFailure('expected a finite number', 'schema')
    return x`,
  kDiv: `def kDiv(l, r):
    l = kNum(l)
    r = kNum(r)
    if kTypeOf(r) in ('Int', 'Float') and r == 0 and (isinstance(l, EloDuration) or kPair(l, r) == 'Float'): raise EloFailure('division by zero', 'schema')
    if kPair(l, r) == 'Float': return l / r
    if isinstance(l, EloDuration) and kTypeOf(r) in ('Int', 'Float'): return l.divide(r)
    kNoOperator('/', l, r)`,
  // 32-bit operations. bool is a subclass of int in Python, refused here.
  kU32: `def kU32(a):
    if isinstance(a, bool) or not isinstance(a, int): kRefuse('Int', a)
    return a & 0xFFFFFFFF`,
  kXor32: `def kXor32(a, b):
    return kU32(a) ^ kU32(b)`,
  kAnd32: `def kAnd32(a, b):
    return kU32(a) & kU32(b)`,
  kOr32: `def kOr32(a, b):
    return kU32(a) | kU32(b)`,
  kShl32: `def kShl32(a, n):
    return (kU32(a) << (kU32(n) & 31)) & 0xFFFFFFFF`,
  kShr32: `def kShr32(a, n):
    return kU32(a) >> (kU32(n) & 31)`,
  kMul32: `def kMul32(a, b):
    return (kU32(a) * kU32(b)) & 0xFFFFFFFF`,
  kChr: `def kChr(n):
    kArg(n, 'Int')
    if n < 0 or n > 0x10FFFF or 0xD800 <= n <= 0xDFFF: raise EloFailure('expected a code point, got ' + str(n), 'schema')
    return chr(n)`,
  kMod: `def kMod(l, r):
    l = kNum(l)
    r = kNum(r)
    if kPair(l, r) != 'Float': kNoOperator('%', l, r)
    if r == 0: raise EloFailure('division by zero', 'schema')
    return l % r`,
  kPow: `def kPow(l, r):
    l = kNum(l)
    r = kNum(r)
    if kPair(l, r) != 'Float': kNoOperator('^', l, r)
    if isinstance(l, int) and isinstance(r, int) and r > 1 and abs(l) > 1 and r * math.log2(abs(l)) > 1025: raise EloFailure('a whole number is one a float holds, of at most 1024 bits', 'schema')
    if l < 0 and isinstance(r, float) and math.isfinite(r) and not r.is_integer(): raise EloFailure('a negative number has no fractional power', 'schema')
    if l == 0 and r < 0: raise EloFailure('division by zero', 'schema')
    try: return kWhole(l ** r)
    except OverflowError: return 0.0 if (abs(l) > 1) != (r > 0) else -math.inf if l < 0 and r % 2 == 1 else math.inf`,
  // math.sqrt would take True as 1, and raises ValueError on a negative number.
  kSqrt: `def kSqrt(x):
    x = kNum(x)
    if isinstance(x, bool) or not isinstance(x, (int, float)): kRefuse('Int or Float', x)
    if x < 0: raise EloFailure('sqrt of a negative number', 'schema')
    return math.sqrt(x)`,
  kNeg: `def kNeg(v):
    if isinstance(v, EloDuration): return v.negate()
    return -kArg(v, 'Int', 'Float')`,
  kPos: `def kPos(v):
    return kArg(v, 'Int', 'Float')`,
  kBool: `def kBool(v):
    if isinstance(v, bool): return v
    if isinstance(v, str):
        if v == 'true': return True
        if v == 'false': return False
    raise EloFailure('.: expected Bool, got ' + (kQuote(v) if isinstance(v, str) else kTypeOf(v)), 'schema', '.')`,
  kParseDate: `def kParseDate(v, tz):
    v = kWall(v, tz)
    if isinstance(v, _dt.datetime): return _elo_dt(v.year, v.month, v.day)
    if isinstance(v, str) and re.fullmatch('${DATE}', v):
        try: return _elo_dt(*[int(x) for x in v.split('-')])
        except ValueError: pass
    raise EloFailure('.: expected Date (YYYY-MM-DD), got ' + (kQuote(v) if isinstance(v, str) else kTypeOf(v)), 'schema', '.')`,
  // `Duration:duration` is the identity, so `Duration:any` has to accept a
  // Duration too — `EloDuration.from_iso` alone fed one to `re.match` and
  // raised a host TypeError. kParseDate and kParseDatetime already did this;
  // this is the third of three, and it was the one left out.
  kParseDuration: `def kParseDuration(v):
    if isinstance(v, EloDuration): return v
    if isinstance(v, str): return EloDuration.from_iso(v)
    # Duration(interval) is the interval's length on the typed path.
    if isinstance(v, EloInterval): return EloDuration.from_timedelta(v.end - v.start)
    return EloDuration.from_iso(v)`,
  kParseDatetime: `def kParseDatetime(v, tz):
    v = kWall(v, tz)
    if isinstance(v, _dt.datetime): return v
    m = re.fullmatch('([0-9]{4})-([0-9]{2})-([0-9]{2})(?:T([0-9]{2}):([0-9]{2})(?::([0-9]{2})(?:[.]([0-9]+))?)?(Z|([+-])([0-9]{2}):([0-9]{2}))?)?', v) if isinstance(v, str) and re.fullmatch('${DATETIME}', v) else None
    if m:
        try:
            d = _elo_dt(int(m[1]), int(m[2]), int(m[3]), int(m[4] or 0), int(m[5] or 0), int(m[6] or 0))
            d = d + _dt.timedelta(milliseconds=int(((m[7] or '') + '000')[0:3]))
            if m[9]: d = d - _dt.timedelta(minutes=(int(m[10]) * 60 + int(m[11])) * (1 if m[9] == '+' else -1))
            return kWall(d.replace(tzinfo=_dt.timezone.utc), tz) if m[8] else d
        except (ValueError, OverflowError, EloFailure): pass
    raise EloFailure('.: expected Datetime, got ' + ('invalid datetime ' + kQuote(v) if isinstance(v, str) else kTypeOf(v)), 'schema', '.')`,
  // Parser helpers - return Result: { "success": bool, "path": str, "message": str, "value": any, "cause": list }
  // A parser is `(v, w)` and answers the value; see pFail in JavaScript.
  kQuote: `def kQuote(s):
    return repr(s[:100] + '...' if len(s) > 100 else s)`,
  pFail: `def pFail(w, m, k="schema", l=None):
    w[2] = {"path": "", "message": m, "kind": k, "label": l}
    return None`,
  pUnder: `def pUnder(w, k):
    w[2]["path"] = "." + str(k) + w[2]["path"]
    return None`,
  pRead: `def pRead(parser, v):
    w = [0, 0, None]
    r = parser(v, w)
    if w[2] is None: return r
    path = w[2]["path"] or "."
    raise EloFailure(path + ": " + w[2]["message"], w[2]["kind"], path, w[2]["label"])`,
  // A failure carrying what a host branches on: the message is prose and is
  // not promised to anyone, `kind`, `path` and `label` are the interface.
  EloFailure: `class EloFailure(Exception):
    def __init__(self, message, kind=None, path=None, label=None):
        super().__init__(message)
        self.kind = kind
        self.path = path
        self.label = label`,
  // A guard or a check: no path, since it is about the expression it guards
  // rather than about a place in the input.
  // A guard or a check, as an expression: Python has no `raise` in one, so the
  // condition is tested by a call that answers True or raises.
  pAssert: `def pAssert(cond, k, l, m):
    if not cond: raise EloFailure(m, k, None, l)
    return True`,
  pAny: `def pAny(v, w):
    return v`,
  pNull: `def pNull(v, w):
    if v is None: return None
    return pFail(w, "expected Null, got " + type(v).__name__)`,
  pString: `def pString(v, w):
    if isinstance(v, str): return v
    return pFail(w, "expected String, got " + ("Null" if v is None else type(v).__name__))`,
  pInt: `def pInt(v, w):
    if isinstance(v, bool): return pFail(w, "expected Int, got Bool")
    if isinstance(v, int):
        try: return kWhole(v)
        except EloFailure as e: return pFail(w, str(e))
    if isinstance(v, str):
        try: return kInt(v)
        except: pass
    return pFail(w, "expected Int, got " + ("Null" if v is None else kQuote(v) if isinstance(v, str) else type(v).__name__))`,
  pFloat: `def pFloat(v, w):
    if type(v) is float: return v
    if isinstance(v, bool): return pFail(w, "expected Float, got Bool")
    if isinstance(v, (int, float, _Decimal)): return float(kNum(v))
    if isinstance(v, str):
        try: return kFloat(v)
        except: pass
    return pFail(w, "expected Float, got " + ("Null" if v is None else kQuote(v) if isinstance(v, str) else type(v).__name__))`,
  pBool: `def pBool(v, w):
    if isinstance(v, bool): return v
    if v == "true": return True
    if v == "false": return False
    return pFail(w, "expected Bool, got " + ("Null" if v is None else kQuote(v) if isinstance(v, str) else type(v).__name__))`,
  pDuration: `def pDuration(v, w):
    # An interval stands for its length, as Duration(interval) does.
    if isinstance(v, (EloDuration, EloInterval)): return kParseDuration(v)
    if isinstance(v, str):
        try: return EloDuration.from_iso(v)
        except: pass
    return pFail(w, "expected Duration (ISO 8601), got " + ("Null" if v is None else kQuote(v) if isinstance(v, str) else type(v).__name__))`,
  pData: `def pData(v, w):
    if isinstance(v, str):
        try: return kJson(v)
        except: return pFail(w, "invalid JSON: " + kQuote(v))
    return v`,
  pDate: `def pDate(v, w, tz):
    try: return kParseDate(v, tz)
    except EloFailure: return pFail(w, "expected Date (YYYY-MM-DD), got " + ("Null" if v is None else kQuote(v) if isinstance(v, str) else type(v).__name__))`,
  pDateIn: `def pDateIn(tz):
    return lambda v, w: pDate(v, w, tz)`,
  pDatetime: `def pDatetime(v, w, tz):
    try: return kParseDatetime(v, tz)
    except EloFailure: return pFail(w, "expected Datetime, got " + ("Null" if v is None else "invalid datetime " + kQuote(v) if isinstance(v, str) else type(v).__name__))`,
  pDatetimeIn: `def pDatetimeIn(tz):
    return lambda v, w: pDatetime(v, w, tz)`,
  pSchema: `def pSchema(props, extras_mode, extras_parser=None, dig=None):
    known = {p[0] for p in props}
    def parser(v, w):
        if not isinstance(v, dict) and not (dig and kTypeOf(v) == 'Unknown'): return pFail(w, "expected object, got " + ("Null" if v is None else type(v).__name__))
        o = {}
        for key, prop_parser, optional in props:
            kWalk(w)
            x = kDig(v, key, dig) if dig else v.get(key)
            if optional and x is None: continue
            r = prop_parser(x, w)
            if w[2] is not None:
                # A key that never arrived is a different event from one that
                # arrived and was refused, and only the schema can tell them
                # apart: a dict answers None for both.
                if x is None and not (isinstance(v, dict) and key in v): w[2]["kind"] = "missing"
                return pUnder(w, key)
            o[key] = r
        # Under a dig, an object of the host has the fields the schema names, and no others to look for.
        if not isinstance(v, dict): return o
        if extras_mode == "closed":
            for k in v:
                if k not in known:
                    pFail(w, "unexpected attribute")
                    return pUnder(w, k)
        elif extras_mode == "typed" and extras_parser is not None:
            for k in v:
                if k in known: continue
                kWalk(w)
                r = extras_parser(v[k], w)
                if w[2] is not None: return pUnder(w, k)
                o[k] = r
        return o
    return parser`,
  pArray: `def pArray(elem_parser):
    def parser(v, w):
        if not isinstance(v, list): return pFail(w, "expected array, got " + ("Null" if v is None else type(v).__name__))
        a = []
        for i, e in enumerate(v):
            kWalk(w)
            r = elem_parser(e, w)
            if w[2] is not None: return pUnder(w, i)
            a.append(r)
        return a
    return parser`,
  pUnion: `def pUnion(parsers):
    def parser(v, w):
        for up in parsers:
            r = up(v, w)
            if w[2] is None: return r
            w[2] = None
            kWalk(w)
        return pFail(w, "no union alternative matched")
    return parser`,
  pSubtype: `def pSubtype(base_parser, checks):
    def parser(v, w):
        r = base_parser(v, w)
        if w[2] is not None: return None
        for message, label, check in checks:
            if not check(r): return pFail(w, message, "constraint", label)
        return r
    return parser`,
});

export const JS_HELPERS: Record<string, string> = helpersFor().js;
export const RUBY_HELPERS: Record<string, string> = helpersFor().ruby;
export const PY_HELPERS: Record<string, string> = helpersFor().python;
