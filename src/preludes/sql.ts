/**
 * SQL prelude: the PL/pgSQL runtime helpers the SQL compiler calls.
 *
 * This is the one difference from the other three targets. The JavaScript,
 * Ruby and Python preludes are *prepended to the compiled expression*; this
 * one cannot be, because a pure SQL expression has nowhere to define a
 * function. It has to be installed in the database once, which makes it a
 * deployment step for the host:
 *
 *     eloc --prelude-only -t sql | psql "$DATABASE_URL"
 *
 * `src/bindings/sql.ts` is the only place calls to these helpers are emitted;
 * `test/unit/sql-prelude-consistency.unit.test.ts` keeps the two in step.
 *
 * String.raw is required: the definitions contain backslash escapes (`\d` in
 * regexes, `'\\'` in elo_string) that a plain template literal would eat.
 */
import { DATE, DATETIME, DECIMAL, DURATION, OFFSET, SPACES, WHOLE } from '../grammars';
import { DEFAULT_LIMITS, Limits } from '../limits';

const PRELUDES = new Map<string, string>();

/**
 * The SQL prelude with the limits of the compiled code written in it. A host
 * that compiles with its own `maxStringLength` or `maxSearchCost` installs the
 * prelude made with the same.
 */
export function sqlPreludeFor(limits: Pick<Limits, 'maxStringLength' | 'maxSearchCost'> = DEFAULT_LIMITS): string {
  const key = `${limits.maxStringLength}/${limits.maxSearchCost}`;
  let prelude = PRELUDES.get(key);
  if (prelude === undefined) PRELUDES.set(key, (prelude = preludeWith(limits.maxStringLength, limits.maxSearchCost)));
  return prelude;
}

const preludeWith = (MAX_STRING_LENGTH: number, MAX_SEARCH_COST: number): string => String.raw`-- Elo SQL runtime helper functions
-- These functions support type coercion and error handling
--
-- Unlike the JavaScript, Ruby and Python preludes, this one is NOT prepended
-- to the compiled expression: a pure SQL expression cannot define a function.
-- Install it in the database once, before running any compiled Elo:
--
--   eloc --prelude-only -t sql | psql "$DATABASE_URL"
--
-- Every definition is CREATE OR REPLACE, so re-running it is idempotent.

-- Error handling: throw an exception with the given message
CREATE OR REPLACE FUNCTION elo_fail(msg TEXT) RETURNS VOID AS $$
BEGIN
  RAISE EXCEPTION '%', msg;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- fail() as a branch: the condition of a CASE, so that the CASE keeps the type
-- of its other branch. elo_fail is VOID, and a CASE with a VOID branch is VOID
-- or does not compile. VOLATILE, or PostgreSQL may run it while planning,
-- whatever the branch taken.
CREATE OR REPLACE FUNCTION elo_raise(msg TEXT) RETURNS BOOLEAN AS $$
BEGIN
  RAISE EXCEPTION '%', msg;
END;
$$ LANGUAGE plpgsql VOLATILE;

-- x | fail(msg): x, or the failure when x is null. The answer has the type of
-- x, which is written once. VOLATILE for the same reason.
CREATE OR REPLACE FUNCTION elo_or_fail(v ANYCOMPATIBLE, msg TEXT) RETURNS ANYCOMPATIBLE AS $$
BEGIN
  IF v IS NULL THEN
    RAISE EXCEPTION '%', msg;
  END IF;
  RETURN v;
END;
$$ LANGUAGE plpgsql VOLATILE;

-- What a failed assertion answers: an error of the statement, which the
-- session survives. VOLATILE, so that the planner does not call it while it
-- folds the constants of a branch that is never taken.
CREATE OR REPLACE FUNCTION elo_assertion_failed(msg TEXT) RETURNS BOOLEAN AS $$
BEGIN
  RAISE EXCEPTION '%', msg;
END;
$$ LANGUAGE plpgsql VOLATILE;

-- Type selectors. Each reads a string in one grammar, the same on every
-- target, and only then casts: PostgreSQL's own casts read far more ('now',
-- 'NaN', '1_0', '0x10', '1 day', 'January 5, 2024'), and what a selector
-- accepts must not depend on where the expression runs. A value that is not a
-- string is accepted when it is already of the kind, and refused otherwise.

-- Type selector: Int - parse string to integer, throws on failure
CREATE OR REPLACE FUNCTION elo_int(v TEXT) RETURNS INTEGER AS $$
BEGIN
  IF v IS NULL OR v !~ '^${SPACES}${WHOLE}${SPACES}$' THEN
    RAISE EXCEPTION '.: expected Int, got %', coalesce(quote_literal(v), 'Null');
  END IF;
  RETURN btrim(v, E' \t\n\r\f\v')::INTEGER;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

CREATE OR REPLACE FUNCTION elo_int(v ANYELEMENT) RETURNS INTEGER AS $$
BEGIN
  IF pg_typeof(v) IN ('smallint'::regtype, 'integer'::regtype, 'bigint'::regtype) THEN RETURN v::INTEGER; END IF;
  IF pg_typeof(v) IN ('real'::regtype, 'double precision'::regtype, 'numeric'::regtype) THEN RETURN trunc(v::NUMERIC)::INTEGER; END IF;
  IF pg_typeof(v) IN ('character varying'::regtype, 'character'::regtype) THEN RETURN elo_int(v::TEXT); END IF;
  RAISE EXCEPTION '.: expected Int, got %', pg_typeof(v);
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Type selector: Float - parse string to double precision, throws on failure
CREATE OR REPLACE FUNCTION elo_float(v TEXT) RETURNS DOUBLE PRECISION AS $$
BEGIN
  IF v IS NULL OR v !~ '^${SPACES}${DECIMAL}${SPACES}$' THEN
    RAISE EXCEPTION '.: expected Float, got %', coalesce(quote_literal(v), 'Null');
  END IF;
  RETURN btrim(v, E' \t\n\r\f\v')::DOUBLE PRECISION;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

CREATE OR REPLACE FUNCTION elo_float(v ANYELEMENT) RETURNS DOUBLE PRECISION AS $$
BEGIN
  IF pg_typeof(v) IN ('smallint'::regtype, 'integer'::regtype, 'bigint'::regtype, 'real'::regtype, 'double precision'::regtype, 'numeric'::regtype) THEN RETURN v::DOUBLE PRECISION; END IF;
  IF pg_typeof(v) IN ('character varying'::regtype, 'character'::regtype) THEN RETURN elo_float(v::TEXT); END IF;
  RAISE EXCEPTION '.: expected Float, got %', pg_typeof(v);
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Type selector: Bool - 'true' or 'false', throws on anything else
CREATE OR REPLACE FUNCTION elo_bool(v TEXT) RETURNS BOOLEAN AS $$
BEGIN
  IF v = 'true' THEN RETURN TRUE; END IF;
  IF v = 'false' THEN RETURN FALSE; END IF;
  RAISE EXCEPTION '.: expected Bool, got %', coalesce(quote_literal(v), 'Null');
END;
$$ LANGUAGE plpgsql IMMUTABLE;

CREATE OR REPLACE FUNCTION elo_bool(v ANYELEMENT) RETURNS BOOLEAN AS $$
BEGIN
  IF pg_typeof(v) = 'boolean'::regtype THEN RETURN v::BOOLEAN; END IF;
  IF pg_typeof(v) IN ('character varying'::regtype, 'character'::regtype) THEN RETURN elo_bool(v::TEXT); END IF;
  RAISE EXCEPTION '.: expected Bool, got %', pg_typeof(v);
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- NOW and TODAY, in the timezone of the program. The clock is the one of the
-- transaction, as CURRENT_TIMESTAMP is. The timezone comes from the program
-- and not from here: this prelude is installed once per database.
CREATE OR REPLACE FUNCTION elo_now(tz TEXT) RETURNS TIMESTAMP AS $$
BEGIN
  RETURN CURRENT_TIMESTAMP AT TIME ZONE tz;
END;
$$ LANGUAGE plpgsql STABLE;

CREATE OR REPLACE FUNCTION elo_today(tz TEXT) RETURNS DATE AS $$
BEGIN
  RETURN elo_now(tz)::DATE;
END;
$$ LANGUAGE plpgsql STABLE;

-- A column whose type the program does not say: a timestamptz is an instant,
-- which reads as the calendar date it is in the timezone of the program and not
-- in the session's. Anything else is what it is. In SQL and not PL/pgSQL, so
-- that the planner writes it in place, and an index of the column is still used.
CREATE OR REPLACE FUNCTION elo_calendar(v ANYELEMENT, tz TEXT) RETURNS ANYELEMENT AS $$
  SELECT v;
$$ LANGUAGE sql IMMUTABLE;

-- Written for these two as well: PostgreSQL would rather make a timestamptz of
-- them, in the timezone of the session, than take the function for anything.
CREATE OR REPLACE FUNCTION elo_calendar(v TIMESTAMP, tz TEXT) RETURNS TIMESTAMP AS $$
  SELECT v;
$$ LANGUAGE sql IMMUTABLE;

CREATE OR REPLACE FUNCTION elo_calendar(v DATE, tz TEXT) RETURNS DATE AS $$
  SELECT v;
$$ LANGUAGE sql IMMUTABLE;

CREATE OR REPLACE FUNCTION elo_calendar(v TIMESTAMPTZ, tz TEXT) RETURNS TIMESTAMP AS $$
  SELECT v AT TIME ZONE tz;
$$ LANGUAGE sql IMMUTABLE;

-- A date of the answer, as the instant it is in the timezone of the program: a
-- column next to a Datetime, whose type the program does not say.
CREATE OR REPLACE FUNCTION elo_instant(v ANYELEMENT, tz TEXT) RETURNS ANYELEMENT AS $$
  SELECT v;
$$ LANGUAGE sql IMMUTABLE;

CREATE OR REPLACE FUNCTION elo_instant(v TIMESTAMP, tz TEXT) RETURNS TIMESTAMPTZ AS $$
  SELECT v AT TIME ZONE tz;
$$ LANGUAGE sql IMMUTABLE;

CREATE OR REPLACE FUNCTION elo_instant(v DATE, tz TEXT) RETURNS TIMESTAMPTZ AS $$
  SELECT v::timestamp AT TIME ZONE tz;
$$ LANGUAGE sql IMMUTABLE;

-- Type selector: Date - parse ISO date string, throws on failure
CREATE OR REPLACE FUNCTION elo_date(v TEXT, tz TEXT) RETURNS DATE AS $$
BEGIN
  IF v IS NULL OR v !~ '^${DATE}$' THEN
    RAISE EXCEPTION '.: expected Date (YYYY-MM-DD), got %', coalesce(quote_literal(v), 'Null');
  END IF;
  RETURN v::DATE;
EXCEPTION WHEN OTHERS THEN
  RAISE EXCEPTION '.: expected Date (YYYY-MM-DD), got %', coalesce(quote_literal(v), 'Null');
END;
$$ LANGUAGE plpgsql IMMUTABLE;

CREATE OR REPLACE FUNCTION elo_date(v ANYELEMENT, tz TEXT) RETURNS DATE AS $$
BEGIN
  IF pg_typeof(v) IN ('date'::regtype, 'timestamp without time zone'::regtype) THEN RETURN v::DATE; END IF;
  IF pg_typeof(v) = 'timestamp with time zone'::regtype THEN RETURN (v::TIMESTAMPTZ AT TIME ZONE tz)::DATE; END IF;
  IF pg_typeof(v) IN ('character varying'::regtype, 'character'::regtype) THEN RETURN elo_date(v::TEXT, tz); END IF;
  RAISE EXCEPTION '.: expected Date, got %', pg_typeof(v);
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Type selector: Datetime - parse ISO datetime string, throws on failure.
-- A string that names an offset, and a timestamptz, are converted to tz, the
-- timezone of the program: the cast to a timestamp alone drops the offset
-- without a word. A string that names none is a calendar date already.
CREATE OR REPLACE FUNCTION elo_datetime(v TEXT, tz TEXT) RETURNS TIMESTAMP AS $$
DECLARE
  d TIMESTAMP;
BEGIN
  IF v IS NULL OR v !~ '^${DATETIME}$' THEN
    RAISE EXCEPTION '.: expected Datetime, got invalid datetime %', coalesce(quote_literal(v), 'Null');
  END IF;
  IF v ~ '${OFFSET}$' THEN
    -- Converted, it may have left the years a date is written in, which
    -- PostgreSQL goes on counting.
    d := v::TIMESTAMPTZ AT TIME ZONE tz;
    IF d < '0001-01-01' OR d >= '10000-01-01' THEN RAISE EXCEPTION 'a date is of the years 1 to 9999'; END IF;
    RETURN d;
  END IF;
  RETURN v::TIMESTAMP;
EXCEPTION WHEN OTHERS THEN
  RAISE EXCEPTION '.: expected Datetime, got invalid datetime %', coalesce(quote_literal(v), 'Null');
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- A field of the input declared a Date, read from the JSON form of the input:
-- the text of a timestamptz column is an instant, and its day is the one it has
-- in the timezone of the program.
CREATE OR REPLACE FUNCTION elo_day(v TEXT, tz TEXT) RETURNS DATE AS $$
BEGIN
  IF v IS NULL THEN RETURN NULL; END IF;
  IF v ~ 'T' THEN RETURN elo_datetime(v, tz)::DATE; END IF;
  RETURN elo_date(v, tz);
END;
$$ LANGUAGE plpgsql IMMUTABLE;

CREATE OR REPLACE FUNCTION elo_datetime(v ANYELEMENT, tz TEXT) RETURNS TIMESTAMP AS $$
BEGIN
  IF pg_typeof(v) IN ('date'::regtype, 'timestamp without time zone'::regtype) THEN RETURN v::TIMESTAMP; END IF;
  IF pg_typeof(v) = 'timestamp with time zone'::regtype THEN RETURN v::TIMESTAMPTZ AT TIME ZONE tz; END IF;
  IF pg_typeof(v) IN ('character varying'::regtype, 'character'::regtype) THEN RETURN elo_datetime(v::TEXT, tz); END IF;
  RAISE EXCEPTION '.: expected Datetime, got %', pg_typeof(v);
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Type selector: Duration - parse ISO duration string, throws on failure.
-- The grammar is the literal's: whole numbers of each unit, a fraction on the
-- seconds only, no sign.
CREATE OR REPLACE FUNCTION elo_duration(v TEXT) RETURNS INTERVAL AS $$
BEGIN
  IF v IS NULL OR v !~ '^${DURATION}$' THEN
    RAISE EXCEPTION '.: expected Duration (ISO 8601), got %', coalesce(quote_literal(v), 'Null');
  END IF;
  RETURN v::INTERVAL;
EXCEPTION WHEN OTHERS THEN
  RAISE EXCEPTION '.: expected Duration (ISO 8601), got %', coalesce(quote_literal(v), 'Null');
END;
$$ LANGUAGE plpgsql IMMUTABLE;

CREATE OR REPLACE FUNCTION elo_duration(v ANYELEMENT) RETURNS INTERVAL AS $$
BEGIN
  IF pg_typeof(v) = 'interval'::regtype THEN RETURN v::INTERVAL; END IF;
  IF pg_typeof(v) IN ('character varying'::regtype, 'character'::regtype) THEN RETURN elo_duration(v::TEXT); END IF;
  RAISE EXCEPTION '.: expected Duration, got %', pg_typeof(v);
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Type selector: Data - parse JSON string to JSONB, throws on failure
CREATE OR REPLACE FUNCTION elo_data(v TEXT) RETURNS JSONB AS $$
BEGIN
  RETURN v::JSONB;
EXCEPTION WHEN OTHERS THEN
  RAISE EXCEPTION '.: invalid JSON: %', quote_literal(v);
END;
$$ LANGUAGE plpgsql IMMUTABLE;

CREATE OR REPLACE FUNCTION elo_data(v ANYELEMENT) RETURNS JSONB AS $$
BEGIN
  RETURN to_jsonb(v);
EXCEPTION WHEN OTHERS THEN
  RAISE EXCEPTION '.: expected Data, got %', pg_typeof(v);
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Patch a value at a path in JSONB, creating intermediate structures as needed
CREATE OR REPLACE FUNCTION elo_patch(data JSONB, path TEXT[], value JSONB) RETURNS JSONB AS $$
DECLARE
  seg TEXT;
  rest TEXT[];
  next_default JSONB;
  existing JSONB;
  arr JSONB;
  obj JSONB;
  i INTEGER;
  arr_len INTEGER;
BEGIN
  IF array_length(path, 1) IS NULL OR array_length(path, 1) = 0 THEN
    RETURN value;
  END IF;

  seg := path[1];
  rest := path[2:];

  -- Determine what default structure to create for next level
  IF array_length(rest, 1) IS NULL OR array_length(rest, 1) = 0 THEN
    next_default := 'null'::jsonb;
  ELSIF rest[1] ~ '^\d+$' THEN
    next_default := '[]'::jsonb;
  ELSE
    next_default := '{}'::jsonb;
  END IF;

  -- Is this an array index?
  IF seg ~ '^\d+$' THEN
    i := seg::INTEGER;
    IF data IS NOT NULL AND jsonb_typeof(data) != 'null' AND jsonb_typeof(data) != 'array' THEN
      RAISE EXCEPTION 'cannot patch array index on non-array';
    END IF;
    arr := COALESCE(NULLIF(data, 'null'::jsonb), '[]'::jsonb);
    arr_len := jsonb_array_length(arr);
    -- A short expression (patch([], .N, 1)) must not force an N-element array:
    -- bound the fill, of all the indexes left in the path together, by the
    -- same limit as string repeat/pad.
    IF (SELECT SUM(x::NUMERIC) FROM UNNEST(path) AS x WHERE x ~ '^\d+$') >= ${MAX_STRING_LENGTH} THEN
      RAISE EXCEPTION 'Array length limit (%) exceeded; raise the limit maxStringLength of the compiler to allow larger arrays', ${MAX_STRING_LENGTH};
    END IF;
    -- Extend with nulls in a single concatenation. A per-element loop re-copies
    -- the growing array each step, which is O(N^2) and let a modest index pin a
    -- database backend for minutes.
    IF arr_len <= i THEN
      arr := arr || COALESCE((SELECT jsonb_agg('null'::jsonb) FROM generate_series(arr_len, i)), '[]'::jsonb);
    END IF;
    existing := arr->i;
    IF existing IS NULL OR jsonb_typeof(existing) = 'null' THEN
      existing := next_default;
    END IF;
    arr := jsonb_set(arr, ARRAY[i::TEXT], elo_patch(existing, rest, value));
    RETURN arr;
  ELSE
    -- Object key
    IF data IS NOT NULL AND jsonb_typeof(data) != 'null' AND jsonb_typeof(data) = 'array' THEN
      RAISE EXCEPTION 'cannot patch object key on array';
    END IF;
    obj := COALESCE(NULLIF(data, 'null'::jsonb), '{}'::jsonb);
    existing := obj->seg;
    IF existing IS NULL OR jsonb_typeof(existing) = 'null' THEN
      existing := next_default;
    END IF;
    RETURN jsonb_set(obj, ARRAY[seg], elo_patch(existing, rest, value));
  END IF;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- A list field of the input, as an array of the texts of its elements: the
-- emission casts it to the type the input declares. NULL for a field that is
-- absent or null, and a failure for a value that is not a list, as on the
-- other targets a value that breaks its declared type is.
CREATE OR REPLACE FUNCTION elo_list(v JSONB) RETURNS TEXT[] AS $$
BEGIN
  IF v IS NULL OR jsonb_typeof(v) = 'null' THEN RETURN NULL; END IF;
  IF jsonb_typeof(v) <> 'array' THEN
    RAISE EXCEPTION 'expected List, got %', jsonb_typeof(v);
  END IF;
  RETURN ARRAY(SELECT jsonb_array_elements_text(v));
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- The input of a program, read by the type the host declares: checked, and
-- converted where a text stands for a value, as the schemas of the other
-- targets do it. t is that type, as the compiler describes it: the name of one
-- of Elo's types, ["list", T], ["union", [T, ...]] or
-- ["record", [[key, optional, T], ...], extras], where extras is "closed",
-- "ignored" or ["typed", T]. loc is where v stands in the input. A row is read
-- from its JSON form, where a timestamptz declared a Date is the text of an
-- instant and an interval is the text PostgreSQL writes for it.
CREATE OR REPLACE FUNCTION elo_read(v JSONB, t JSONB, tz TEXT, is_row BOOLEAN, loc TEXT) RETURNS JSONB AS $$
DECLARE
  form TEXT := CASE WHEN jsonb_typeof(t) = 'string' THEN t #>> '{}' ELSE t ->> 0 END;
  kind TEXT := COALESCE(jsonb_typeof(v), 'null');
  s TEXT;
  n NUMERIC;
  i INTEGER := 0;
  part JSONB;
  x JSONB;
  key TEXT;
  keys TEXT[] := ARRAY[]::TEXT[];
  vals JSONB[] := ARRAY[]::JSONB[];
  known TEXT[] := ARRAY[]::TEXT[];
BEGIN
  v := COALESCE(v, 'null'::jsonb);
  IF kind = 'string' THEN s := v #>> '{}'; END IF;

  IF form = 'Any' THEN
    RETURN v;
  ELSIF form = 'String' THEN
    IF kind = 'string' THEN RETURN v; END IF;
  ELSIF form = 'Null' THEN
    IF kind = 'null' THEN RETURN v; END IF;
  ELSIF form = 'Bool' THEN
    IF kind = 'boolean' THEN RETURN v; END IF;
    IF s = 'true' THEN RETURN 'true'::jsonb; END IF;
    IF s = 'false' THEN RETURN 'false'::jsonb; END IF;
  ELSIF form = 'Int' THEN
    -- A whole number is one a float holds, which has 309 digits at most.
    IF kind = 'number' THEN n := v::NUMERIC;
    ELSIF s ~ '^[[:space:]]*[+-]?[0-9]+[[:space:]]*$' AND LENGTH(ltrim(btrim(s, E' \t\n\r\f\v'), '+-0')) <= 309 THEN n := btrim(s, E' \t\n\r\f\v')::NUMERIC;
    END IF;
    IF n = trunc(n) AND abs(n) <= 1.7976931348623157e308 THEN RETURN to_jsonb(trunc(n)); END IF;
  ELSIF form = 'Float' AND kind = 'number' THEN
    IF abs(v::NUMERIC) <= 1.7976931348623157e308 THEN RETURN v; END IF;
  ELSIF form IN ('Float', 'Date', 'Datetime', 'Duration', 'Data') THEN
    IF form = 'Data' AND kind <> 'string' THEN RETURN v; END IF;
    IF kind = 'string' THEN
      BEGIN
        IF form = 'Float' THEN RETURN to_jsonb(elo_float(s)); END IF;
        IF form = 'Data' THEN RETURN s::JSONB; END IF;
        IF form = 'Date' THEN RETURN to_jsonb(CASE WHEN is_row THEN elo_day(s, tz) ELSE elo_date(s, tz) END); END IF;
        -- These two stay the text they are, which says all of the value. The
        -- program reads it again where it uses it.
        IF form = 'Datetime' AND elo_datetime(s, 'UTC') IS NOT NULL THEN RETURN v; END IF;
        IF form = 'Duration' THEN
          IF is_row AND left(s, 1) <> 'P' AND s::INTERVAL::TEXT = s THEN RETURN v; END IF;
          IF elo_duration(s) IS NOT NULL THEN RETURN v; END IF;
        END IF;
      EXCEPTION WHEN OTHERS THEN
        kind := 'string';
      END;
    END IF;

  ELSIF form = 'list' THEN
    IF kind = 'array' THEN
      FOR x IN SELECT * FROM jsonb_array_elements(v) LOOP
        vals := array_append(vals, elo_read(x, t -> 1, tz, is_row, loc || '.' || i));
        i := i + 1;
      END LOOP;
      RETURN to_jsonb(vals);
    END IF;

  ELSIF form = 'union' THEN
    FOR part IN SELECT * FROM jsonb_array_elements(t -> 1) LOOP
      BEGIN
        RETURN elo_read(v, part, tz, is_row, loc);
      EXCEPTION WHEN OTHERS THEN
        i := i + 1;
      END;
    END LOOP;
    RAISE EXCEPTION '%: no union alternative matched', COALESCE(NULLIF(loc, ''), '.');

  ELSIF form = 'record' THEN
    IF kind = 'object' THEN
      FOR part IN SELECT * FROM jsonb_array_elements(t -> 1) LOOP
        key := part ->> 0;
        known := array_append(known, key);
        x := v -> key;
        IF COALESCE(jsonb_typeof(x), 'null') = 'null' AND part -> 1 = 'true'::jsonb THEN CONTINUE; END IF;
        keys := array_append(keys, key);
        vals := array_append(vals, elo_read(x, part -> 2, tz, is_row, loc || '.' || key));
      END LOOP;
      IF t -> 2 <> '"ignored"'::jsonb THEN
        FOR key, x IN SELECT * FROM jsonb_each(v - known) LOOP
          IF t -> 2 = '"closed"'::jsonb THEN RAISE EXCEPTION '%.%: unexpected attribute', loc, key; END IF;
          keys := array_append(keys, key);
          vals := array_append(vals, elo_read(x, t -> 2 -> 1, tz, is_row, loc || '.' || key));
        END LOOP;
      END IF;
      RETURN COALESCE((SELECT jsonb_object_agg(k, e) FROM unnest(keys, vals) AS u(k, e)), '{}'::jsonb);
    END IF;
  END IF;

  RAISE EXCEPTION '%: expected %, got %', COALESCE(NULLIF(loc, ''), '.'),
    CASE form WHEN 'record' THEN 'object' WHEN 'list' THEN 'array' ELSE form END,
    CASE kind WHEN 'null' THEN 'Null' WHEN 'string' THEN to_jsonb(CASE WHEN LENGTH(s) > 100 THEN left(s, 100) || '...' ELSE s END)::TEXT ELSE kind END;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- The input, however the host binds it: a jsonb value, a row of a table, or a
-- value of another type. Both are IMMUTABLE, so that the input is read once,
-- when the query is planned, and not for each row it is compared with.
CREATE OR REPLACE FUNCTION elo_input(v JSONB, t JSONB, tz TEXT) RETURNS JSONB AS $$
BEGIN
  RETURN elo_read(v, t, tz, FALSE, '');
END;
$$ LANGUAGE plpgsql IMMUTABLE;

CREATE OR REPLACE FUNCTION elo_input(v ANYELEMENT, t JSONB, tz TEXT) RETURNS JSONB AS $$
BEGIN
  RETURN elo_read(to_jsonb(v), t, tz, TRUE, '');
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Two texts, or two lists, as one: what + and concat build. The size is known
-- before anything of that size exists, as for every operation that builds.
-- elo_cat is || (a NULL operand answers NULL), elo_concat is CONCAT (a NULL
-- operand is the empty text).
CREATE OR REPLACE FUNCTION elo_cat(a TEXT, b TEXT) RETURNS TEXT AS $$
BEGIN
  IF LENGTH(a)::BIGINT + LENGTH(b) > ${MAX_STRING_LENGTH} THEN
    RAISE EXCEPTION 'String length limit (${MAX_STRING_LENGTH}) exceeded; raise the limit maxStringLength of the compiler to allow larger strings';
  END IF;
  RETURN a || b;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

CREATE OR REPLACE FUNCTION elo_concat(a TEXT, b TEXT) RETURNS TEXT AS $$
BEGIN
  RETURN elo_cat(COALESCE(a, ''), COALESCE(b, ''));
END;
$$ LANGUAGE plpgsql IMMUTABLE;

CREATE OR REPLACE FUNCTION elo_cat_list(a ANYCOMPATIBLEARRAY, b ANYCOMPATIBLEARRAY) RETURNS ANYCOMPATIBLEARRAY AS $$
BEGIN
  IF CARDINALITY(a)::BIGINT + CARDINALITY(b) > ${MAX_STRING_LENGTH} THEN
    RAISE EXCEPTION 'String length limit (${MAX_STRING_LENGTH}) exceeded; raise the limit maxStringLength of the compiler to allow larger strings';
  END IF;
  RETURN a || b;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- String selector: convert any value to Elo literal format
CREATE OR REPLACE FUNCTION elo_string(v JSONB) RETURNS TEXT AS $$
DECLARE
  t TEXT;
  result TEXT;
  elem JSONB;
  key TEXT;
  val JSONB;
  first_elem BOOLEAN;
BEGIN
  IF v IS NULL THEN
    RETURN 'null';
  END IF;
  t := jsonb_typeof(v);
  IF t = 'null' THEN
    RETURN 'null';
  ELSIF t = 'boolean' THEN
    RETURN CASE WHEN v::BOOLEAN THEN 'true' ELSE 'false' END;
  ELSIF t = 'number' THEN
    RETURN v#>>'{}';
  ELSIF t = 'string' THEN
    RETURN '''' || REPLACE(REPLACE(v#>>'{}', '\', '\\'), '''', '\''') || '''';
  ELSIF t = 'array' THEN
    result := '[';
    first_elem := TRUE;
    FOR elem IN SELECT * FROM jsonb_array_elements(v) LOOP
      IF NOT first_elem THEN result := result || ', '; END IF;
      result := elo_cat(result, elo_string(elem));
      first_elem := FALSE;
    END LOOP;
    RETURN result || ']';
  ELSIF t = 'object' THEN
    result := '{';
    first_elem := TRUE;
    FOR key, val IN SELECT * FROM jsonb_each(v) LOOP
      IF NOT first_elem THEN result := result || ', '; END IF;
      result := elo_cat(result, CASE WHEN key ~ '^[a-zA-Z_][a-zA-Z0-9_]*$' THEN key ELSE elo_string(to_jsonb(key)) END || ': ' || elo_string(val));
      first_elem := FALSE;
    END LOOP;
    RETURN result || '}';
  ELSE
    RETURN v::TEXT;
  END IF;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- elo_string for arrays (native PostgreSQL arrays to Elo format)
CREATE OR REPLACE FUNCTION elo_string(v ANYARRAY) RETURNS TEXT AS $$
BEGIN
  -- JSON has no date and no duration: a list of them is written from its elements.
  IF pg_typeof(v) IN ('date[]'::regtype, 'timestamp[]'::regtype, 'interval[]'::regtype) THEN
    RETURN '[' || elo_join(ARRAY(SELECT coalesce(elo_to_string(x), 'null') FROM unnest(v) AS x), ', ') || ']';
  END IF;
  RETURN elo_string(to_jsonb(v));
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- String() where the argument's type is not known statically.
--
-- elo_string *renders*: it quotes a string, so that '[1, 'a']' reads back as
-- Elo. String() *converts*, and on a string that is the identity — which is
-- what the typed String(String) does. Routing the unknown case through
-- elo_string made String(min(['abc'])) answer '''abc''' where String('abc')
-- answered 'abc'. Everything that is not a JSON string renders as before.
CREATE OR REPLACE FUNCTION elo_to_string(v JSONB) RETURNS TEXT AS $$
BEGIN
  IF v IS NOT NULL AND jsonb_typeof(v) = 'string' THEN
    RETURN v#>>'{}';
  END IF;
  RETURN elo_string(v);
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- String() of a date, a datetime and a duration: the text of the literal, as on
-- the other targets. A datetime at midnight is written as a date.
CREATE OR REPLACE FUNCTION elo_to_string(v DATE) RETURNS TEXT AS $$
BEGIN
  RETURN 'D' || to_char(v, 'YYYY-MM-DD');
END;
$$ LANGUAGE plpgsql IMMUTABLE;

CREATE OR REPLACE FUNCTION elo_to_string(v TIMESTAMP) RETURNS TEXT AS $$
DECLARE
  t TEXT := to_char(v, 'HH24:MI:SS');
BEGIN
  RETURN 'D' || to_char(v, 'YYYY-MM-DD') || CASE WHEN t = '00:00:00' THEN '' ELSE 'T' || t END;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- One text for a length, whatever wrote it: years and months apart, as a month
-- is not a number of days, and the rest in days, hours, minutes and seconds.
CREATE OR REPLACE FUNCTION elo_to_string(v INTERVAL) RETURNS TEXT AS $$
DECLARE
  y NUMERIC := date_part('year', v);
  m NUMERIC := date_part('month', v);
  ms NUMERIC := round((date_part('day', v)::NUMERIC * 86400 + date_part('hour', v)::NUMERIC * 3600
    + date_part('minute', v)::NUMERIC * 60 + date_part('second', v)::NUMERIC) * 1000);
  d NUMERIC := trunc(ms / 86400000);
  h NUMERIC := trunc((ms - d * 86400000) / 3600000);
  n NUMERIC := trunc((ms - d * 86400000 - h * 3600000) / 60000);
  s DOUBLE PRECISION := (ms - d * 86400000 - h * 3600000 - n * 60000) / 1000;
  days TEXT := CASE WHEN y = 0 THEN '' ELSE y || 'Y' END || CASE WHEN m = 0 THEN '' ELSE m || 'M' END
    || CASE WHEN d = 0 THEN '' ELSE d || 'D' END;
  hours TEXT := CASE WHEN h = 0 THEN '' ELSE h || 'H' END || CASE WHEN n = 0 THEN '' ELSE n || 'M' END
    || CASE WHEN s = 0 THEN '' ELSE s || 'S' END;
BEGIN
  RETURN CASE WHEN days = '' AND hours = '' THEN 'PT0S' ELSE 'P' || days || CASE WHEN hours = '' THEN '' ELSE 'T' || hours END END;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- The same three where the type is not known statically, and any other value.
CREATE OR REPLACE FUNCTION elo_to_string(v ANYELEMENT) RETURNS TEXT AS $$
BEGIN
  IF v IS NOT NULL THEN
    IF pg_typeof(v) = 'date'::regtype THEN RETURN elo_to_string(v::DATE); END IF;
    IF pg_typeof(v) = 'timestamp'::regtype THEN RETURN elo_to_string(v::TIMESTAMP); END IF;
    IF pg_typeof(v) = 'interval'::regtype THEN RETURN elo_to_string(v::INTERVAL); END IF;
  END IF;
  RETURN elo_to_string(to_jsonb(v));
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- substring(s, start, n): PostgreSQL refuses a count below zero.
CREATE OR REPLACE FUNCTION elo_substring(s TEXT, a INTEGER, n INTEGER) RETURNS TEXT AS $$
BEGIN
  RETURN CASE WHEN n <= 0 THEN '' ELSE SUBSTR(s, a + 1, n) END;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- round(x, n) as the other targets compute it, on floats: a cast to NUMERIC
-- keeps 15 digits, and 1.005 * 100 would be 100.5 where it is just below.
CREATE OR REPLACE FUNCTION elo_round(x DOUBLE PRECISION, n INTEGER) RETURNS DOUBLE PRECISION AS $$
DECLARE
  f DOUBLE PRECISION := CASE WHEN n > 308 THEN 0 ELSE power(10::DOUBLE PRECISION, n) END;
BEGIN
  IF n > 308 THEN RETURN x; END IF;
  RETURN sign(x) * floor(abs(x * f) + 0.5) / f;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- slice(s, a, b): the characters from a to b, where a bound below zero counts
-- from the end.
CREATE OR REPLACE FUNCTION elo_slice(s TEXT, a INTEGER, b INTEGER) RETURNS TEXT AS $$
DECLARE
  first INTEGER := CASE WHEN a < 0 THEN GREATEST(0, LENGTH(s) + a) ELSE a END;
  last INTEGER := CASE WHEN b < 0 THEN GREATEST(0, LENGTH(s) + b) ELSE b END;
BEGIN
  RETURN CASE WHEN last <= first THEN '' ELSE SUBSTR(s, first + 1, last - first) END;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- An interval from its bounds, which are in order. An empty one keeps its
-- bounds: a tsrange that excludes its end forgets them when they are equal.
CREATE OR REPLACE FUNCTION elo_interval(s TIMESTAMP, e TIMESTAMP) RETURNS TSRANGE AS $$
BEGIN
  IF s > e THEN
    RAISE EXCEPTION 'an interval cannot end before it starts';
  END IF;
  RETURN tsrange(s, e, CASE WHEN s = e THEN '[]' ELSE '[)' END);
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- What every search in a text goes through: the text, unless its length times
-- that of what is looked for passes a limit. PostgreSQL searches in one call
-- that neither statement_timeout nor pg_terminate_backend interrupts, so a
-- long search has to be refused before it starts.
CREATE OR REPLACE FUNCTION elo_search(s TEXT, x TEXT) RETURNS TEXT AS $$
BEGIN
  IF (LENGTH(s) - LENGTH(x))::BIGINT * LENGTH(x) > ${MAX_SEARCH_COST} THEN
    RAISE EXCEPTION 'Text search limit (${MAX_SEARCH_COST}) exceeded: the text and what is looked for are too long together; raise the limit maxSearchCost of the compiler to allow longer ones';
  END IF;
  RETURN s;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Where x is in s, from 1, and 0 when it is not there.
CREATE OR REPLACE FUNCTION elo_position(s TEXT, x TEXT) RETURNS INTEGER AS $$
BEGIN
  RETURN POSITION(x IN elo_search(s, x));
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- replace(s, a, b): the first occurrence only, which REPLACE does not do. The
-- text is matched as it is, where a pattern would read '.' as any character.
CREATE OR REPLACE FUNCTION elo_replace(s TEXT, a TEXT, b TEXT) RETURNS TEXT AS $$
DECLARE
  found INTEGER;
BEGIN
  found := elo_position(s, a);
  IF found = 0 THEN RETURN s; END IF;
  IF LENGTH(s)::BIGINT - LENGTH(a) + LENGTH(b) > ${MAX_STRING_LENGTH} THEN
    RAISE EXCEPTION 'String length limit (${MAX_STRING_LENGTH}) exceeded; raise the limit maxStringLength of the compiler to allow larger strings';
  END IF;
  RETURN LEFT(s, found - 1) || b || SUBSTR(s, found + LENGTH(a));
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- replaceAll(s, a, b) and join(list, sep), bounded as on the other targets: a
-- short program could make either build a gigabyte, which work_mem does not
-- cap. The size is known before anything of that size is built.
CREATE OR REPLACE FUNCTION elo_replace_all(s TEXT, a TEXT, b TEXT) RETURNS TEXT AS $$
DECLARE
  n BIGINT;
BEGIN
  -- An empty text is found before every character and at the end.
  IF a = '' THEN
    IF LENGTH(s)::BIGINT + (LENGTH(s) + 1)::BIGINT * LENGTH(b) > ${MAX_STRING_LENGTH} THEN
      RAISE EXCEPTION 'String length limit (${MAX_STRING_LENGTH}) exceeded; raise the limit maxStringLength of the compiler to allow larger strings';
    END IF;
    IF s = '' THEN RETURN b; END IF;
    RETURN b || array_to_string(regexp_split_to_array(s, ''), b) || b;
  END IF;
  n := (LENGTH(s) - LENGTH(REPLACE(elo_search(s, a), a, ''))) / LENGTH(a);
  IF LENGTH(s) + n * (LENGTH(b) - LENGTH(a)) > ${MAX_STRING_LENGTH} THEN
    RAISE EXCEPTION 'String length limit (${MAX_STRING_LENGTH}) exceeded; raise the limit maxStringLength of the compiler to allow larger strings';
  END IF;
  RETURN REPLACE(s, a, b);
END;
$$ LANGUAGE plpgsql IMMUTABLE;

CREATE OR REPLACE FUNCTION elo_join(v ANYARRAY, sep TEXT) RETURNS TEXT AS $$
BEGIN
  -- PostgreSQL writes a boolean of a list t or f, and one alone true or false.
  IF pg_typeof(v) = 'boolean[]'::regtype THEN RETURN elo_join(ARRAY(SELECT x::TEXT FROM unnest(v) AS x), sep); END IF;
  IF LENGTH(array_to_string(v, '')) + LENGTH(sep)::BIGINT * (CARDINALITY(v) - 1) > ${MAX_STRING_LENGTH} THEN
    RAISE EXCEPTION 'String length limit (${MAX_STRING_LENGTH}) exceeded; raise the limit maxStringLength of the compiler to allow larger strings';
  END IF;
  -- A null is an empty text between its separators, which are kept.
  RETURN array_to_string(v, sep, '');
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- split(string, separator). string_to_array answers the whole string for an
-- empty separator, where the other three targets answer its characters, and it
-- is the only way Elo has to walk a string. regexp_split_to_array does split
-- into characters, but answers one empty string for an empty subject.
CREATE OR REPLACE FUNCTION elo_split(v TEXT, sep TEXT) RETURNS TEXT[] AS $$
BEGIN
  IF v = '' THEN RETURN ARRAY[]::TEXT[]; END IF;
  IF sep = '' THEN RETURN regexp_split_to_array(v, ''); END IF;
  RETURN string_to_array(elo_search(v, sep), sep);
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Deep merge two JSONB objects recursively
CREATE OR REPLACE FUNCTION elo_deep_merge(a JSONB, b JSONB) RETURNS JSONB AS $$
DECLARE
  result JSONB;
  key TEXT;
  val JSONB;
BEGIN
  -- If either is not an object, b wins
  IF jsonb_typeof(a) != 'object' OR jsonb_typeof(b) != 'object' THEN
    RETURN b;
  END IF;

  result := a;
  FOR key, val IN SELECT * FROM jsonb_each(b) LOOP
    IF result ? key AND jsonb_typeof(result->key) = 'object' AND jsonb_typeof(val) = 'object' THEN
      result := jsonb_set(result, ARRAY[key], elo_deep_merge(result->key, val));
    ELSE
      result := jsonb_set(result, ARRAY[key], val);
    END IF;
  END LOOP;

  RETURN result;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- String repeat and padding, bounded by the limit maxStringLength. The other
-- targets cap these through kRepeat/kPad; bare REPEAT/LPAD/RPAD let a short
-- expression ('a' * 1e9) build an arbitrarily large string on the backend.
-- The bound is checked on the *result* length, before PostgreSQL allocates it.
CREATE OR REPLACE FUNCTION elo_repeat(s TEXT, n INTEGER) RETURNS TEXT AS $$
BEGIN
  IF n <= 0 THEN RETURN ''; END IF;
  IF LENGTH(s)::BIGINT * n > ${MAX_STRING_LENGTH} THEN
    RAISE EXCEPTION 'String length limit (${MAX_STRING_LENGTH}) exceeded; raise the limit maxStringLength of the compiler to allow larger strings';
  END IF;
  RETURN REPEAT(s, n);
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Floored modulo on doubles. PostgreSQL has no "%" for double precision, and
-- "l - r * FLOOR(l / r)" rounds the quotient, so it is not the answer the
-- other targets give. This is Python's: the exact remainder (C's fmod), then
-- the divisor added once when the signs differ.
--
-- The exact remainder is long division in binary. "t" starts at the largest
-- |r| * 2^k not above |l| and halves back down to |r|; each "x - t" runs with
-- t/2 <= x < 2t, where a double subtraction is exact (Sterbenz). Doubling and
-- halving are exact too. So the loop is bounded by the exponent range: at most
-- about 2,100 passes, whatever the operands.
CREATE OR REPLACE FUNCTION elo_mod(l DOUBLE PRECISION, r DOUBLE PRECISION) RETURNS DOUBLE PRECISION AS $$
DECLARE
  x DOUBLE PRECISION;
  y DOUBLE PRECISION;
  t DOUBLE PRECISION;
  m DOUBLE PRECISION;
BEGIN
  IF r = 0 THEN
    RAISE EXCEPTION 'division by zero' USING ERRCODE = 'division_by_zero';
  END IF;
  IF l = 'NaN'::DOUBLE PRECISION OR r = 'NaN'::DOUBLE PRECISION
     OR l IN ('Infinity'::DOUBLE PRECISION, '-Infinity'::DOUBLE PRECISION) THEN
    RETURN 'NaN'::DOUBLE PRECISION;
  END IF;
  IF r IN ('Infinity'::DOUBLE PRECISION, '-Infinity'::DOUBLE PRECISION) THEN
    m := l;
  ELSE
    x := abs(l);
    y := abs(r);
    -- "t <= x - t" rather than "t * 2 <= x" or "t <= x / 2", and the halving
    -- stops at y rather than below it: PostgreSQL raises on a double that
    -- overflows or underflows, where the other targets give Infinity or 0.
    t := y;
    WHILE t <= x - t LOOP
      t := t * 2;
    END LOOP;
    LOOP
      IF x >= t THEN
        x := x - t;
      END IF;
      EXIT WHEN t <= y;
      t := t / 2;
    END LOOP;
    m := CASE WHEN l < 0 THEN -x ELSE x END;
  END IF;
  IF m = 0 THEN
    RETURN CASE WHEN r < 0 THEN '-0'::DOUBLE PRECISION ELSE 0 END;
  END IF;
  IF (m < 0) <> (r < 0) THEN
    RETURN m + r;
  END IF;
  RETURN m;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

CREATE OR REPLACE FUNCTION elo_lpad(s TEXT, n INTEGER, pad TEXT) RETURNS TEXT AS $$
BEGIN
  IF n > ${MAX_STRING_LENGTH} THEN
    RAISE EXCEPTION 'String length limit (${MAX_STRING_LENGTH}) exceeded; raise the limit maxStringLength of the compiler to allow larger strings';
  END IF;
  IF n <= LENGTH(s) THEN RETURN s; END IF;
  RETURN LPAD(s, n, pad);
END;
$$ LANGUAGE plpgsql IMMUTABLE;

CREATE OR REPLACE FUNCTION elo_rpad(s TEXT, n INTEGER, pad TEXT) RETURNS TEXT AS $$
BEGIN
  IF n > ${MAX_STRING_LENGTH} THEN
    RAISE EXCEPTION 'String length limit (${MAX_STRING_LENGTH}) exceeded; raise the limit maxStringLength of the compiler to allow larger strings';
  END IF;
  IF n <= LENGTH(s) THEN RETURN s; END IF;
  RETURN RPAD(s, n, pad);
END;
$$ LANGUAGE plpgsql IMMUTABLE;
`;

/** The prelude of the default limits. */
export const sqlPrelude = sqlPreludeFor();
