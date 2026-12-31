/**
 * How a number, a date and a duration are written, once for every target.
 *
 * A target's own parser reads more than Elo does, and not what another target
 * reads: a space, 24:00, an offset of +24:00, `1 day`. So a text is matched here
 * first, by the selectors, by the schemas and by the literals of a program, and
 * only then handed to the target.
 *
 * Each pattern is the text of a regular expression in what JavaScript, Ruby,
 * Python and PostgreSQL have in common, and is anchored by whoever uses it. The
 * groups that capture are the units of a duration.
 */

/** What may stand around a number: the spaces of ASCII, listed, as each host has its own. */
export const SPACES = '[ \\t\\n\\r\\f\\v]*';
export const WHOLE = '[+-]?[0-9]+';
export const DECIMAL = '[+-]?(?:[0-9]+(?:[.][0-9]*)?|[.][0-9]+)(?:[eE][+-]?[0-9]+)?';

export const DATE = '[0-9]{4}-[0-9]{2}-[0-9]{2}';
/** `Z`, or an offset that some timezone could have: up to 14 hours. */
export const OFFSET = '(?:Z|[+-](?:(?:0[0-9]|1[0-3]):[0-5][0-9]|14:00))';
/** A date, then an hour and a minute at least, of a day that has 24 hours of 60 minutes. */
export const DATETIME = `${DATE}(?:T(?:[01][0-9]|2[0-3]):[0-5][0-9](?::[0-5][0-9](?:[.][0-9]{1,9})?)?${OFFSET}?)?`;

/** Whole numbers of each unit, in order, a fraction on the seconds only, no sign. */
export const DURATION =
  'P(?=[0-9]|T[0-9])(?:([0-9]{1,15})Y)?(?:([0-9]{1,15})M)?(?:([0-9]{1,15})W)?(?:([0-9]{1,15})D)?' +
  '(?:T(?=[0-9])(?:([0-9]{1,15})H)?(?:([0-9]{1,15})M)?(?:([0-9]{1,15}(?:[.][0-9]{1,9})?)S)?)?';

const LITERALS = {
  date: { pattern: new RegExp(`^${DATE}$`), sign: 'D', like: 'D2024-01-15' },
  datetime: { pattern: new RegExp(`^${DATETIME}$`), sign: 'D', like: 'D2024-01-15T10:30:00' },
  duration: { pattern: new RegExp(`^${DURATION}$`), sign: '', like: 'P1DT2H30M' },
} as const;

/** Whether the calendar has this day: Gregorian for all time, from the year 1. */
function isDay(date: string): boolean {
  const [year, month, day] = date.split('-').map(Number);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return year >= 1 && month >= 1 && month <= 12 && day >= 1 && day <= days[month - 1];
}

/**
 * Refuses a literal that is not one. Asked by the parser, and by the transform,
 * which an AST reaches on its own.
 */
export function assertTemporalLiteral(kind: keyof typeof LITERALS, value: string): void {
  const { pattern, sign, like } = LITERALS[kind];
  const said = sign + (value.length > 100 ? `${value.slice(0, 100)}...` : value);
  if (!pattern.test(value)) {
    throw new Error(`${said} is not a ${kind}: one is written ${like}`);
  }
  if (kind !== 'duration' && !isDay(value.slice(0, 10))) {
    throw new Error(`${said} is not a ${kind}: the calendar has no such day`);
  }
}
