import { OTHER_NAMES } from '../timezones';

const IDENTIFIER_RE = /^[a-zA-Z_][a-zA-Z0-9_]*$/;

/**
 * The prefix every name a binding emits carries (GHSA-pr53).
 *
 * The rule does not consult any target's vocabulary. A binding is always
 * `v_` followed by the Elo name, so no word is a keyword in the emitted code,
 * in any target language, present or added later, and Elo's own names are
 * never refused or rewritten by target-specific lists. The prefix cannot
 * collide with a runtime helper, since none starts with `v_`.
 *
 * The input `_` is not a binding name: each emitter reads it directly.
 *
 * The prefix also keeps Ruby locals lowercase. An uppercase bare name is a
 * constant there: `let Integer = Int in …` would reassign the process-wide
 * `Integer` and break the host.
 */
export const BINDING_PREFIX = 'v_';

export function bindingName(name: unknown, context: string): string {
  const safe = assertSafeIdentifier(name, context);
  return safe === '_' ? safe : BINDING_PREFIX + safe;
}

/**
 * A column of the data in SQL, as a quoted identifier.
 *
 * Written bare, `current_user`, `session_user`, `current_date` and their kind
 * are not columns to PostgreSQL but values it computes: a name is a keyword
 * first. Quoted, a name can only be a column. It is folded to lower case
 * first, which is what PostgreSQL does to a bare name, so `Price` still means
 * the column `price`. The whitelist leaves no quote to escape.
 */
export function sqlColumnName(name: unknown, context: string): string {
  return `"${assertSafeIdentifier(name, context).toLowerCase()}"`;
}

export function assertNumericLiteral(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(
      `Invalid numeric literal value: expected a finite number, got ${typeof value} (${JSON.stringify(value)})`
    );
  }
  return value;
}

/**
 * Render a float literal so that it stays a float in the target language.
 * `1.0` must not emit as `1`: in Ruby, Integer / Integer truncates.
 */
export function formatFloatLiteral(value: unknown): string {
  const n = assertNumericLiteral(value);
  // toFixed switches to exponential notation past 1e21, where the decimal
  // point is pointless anyway.
  return Number.isInteger(n) && Math.abs(n) < 1e21 ? `${n}.0` : `${n}`;
}

export function assertSafeIdentifier(name: unknown, context: string): string {
  if (typeof name !== 'string' || !IDENTIFIER_RE.test(name)) {
    throw new Error(
      `Invalid ${context}: must match ${IDENTIFIER_RE}, got ${JSON.stringify(name)}`
    );
  }
  return name;
}

export function assertSafeDatapathSegment(segment: unknown): string | number {
  if (typeof segment === 'number' && Number.isInteger(segment)) {
    return segment;
  }
  if (typeof segment === 'string' && IDENTIFIER_RE.test(segment)) {
    return segment;
  }
  throw new Error(
    `Invalid datapath segment: must be a safe identifier or integer index, got ${JSON.stringify(segment)}`
  );
}

/**
 * The timezone of a program that is compiled without one: the one of the host
 * that runs it, which is not known here. The helpers read it when they run.
 */
export const DEFAULT_TIMEZONE = 'local';

/**
 * The timezone a program is compiled for, checked: the name of one, as the
 * IANA database writes it, or `local`, the default.
 *
 * The four targets write it as a string literal, through their own escaper.
 * It is held to the characters of a name as well, and to a timezone that
 * exists, so that a misspelled one is refused here and not by each program.
 * The hosts look a name up as it is written, so a known name in other capitals
 * is given back in the capitals of the database.
 */
export function timezoneOf(name: unknown): string {
  if (name === undefined || name === DEFAULT_TIMEZONE) return DEFAULT_TIMEZONE;
  const said = typeof name === 'string' ? JSON.stringify(name.slice(0, 80)) : typeof name;
  if (typeof name !== 'string' || !/^[A-Za-z][A-Za-z0-9_+-]*(\/[A-Za-z0-9_+-]+)*$/.test(name)) {
    throw new Error(`Invalid timezone: expected a name such as Europe/Brussels, got ${said}`);
  }
  let known: string;
  try {
    known = new Intl.DateTimeFormat('en-US', { timeZone: name }).resolvedOptions().timeZone;
  } catch {
    throw new Error(`Unknown timezone: ${said}`);
  }
  const asked = name.toLowerCase();
  if (known.toLowerCase() === asked) return known;
  const other = OTHER_NAMES.find((listed) => listed.toLowerCase() === asked);
  if (other !== undefined) return other;
  throw new Error(`Unknown timezone: ${said} is no name of the IANA database, and hosts read it differently (JavaScript as ${known}). Write one such as Europe/London`);
}
