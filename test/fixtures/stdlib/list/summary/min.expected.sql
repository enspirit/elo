CASE WHEN (SELECT MIN(v) FROM UNNEST(ARRAY[3, 1, 4, 1, 5]) AS v) = 1 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT MIN(v) FROM UNNEST(ARRAY[42]) AS v) = 42 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT MIN(v) FROM UNNEST(ARRAY[-3, -1, -4]) AS v) = -4 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT MIN(v) FROM UNNEST('{}'::text[]) AS v) IS NULL THEN TRUE ELSE elo_assertion_failed('Assertion failed') END


CASE WHEN (SELECT CASE WHEN _r.v IS NULL THEN 'Null' WHEN pg_typeof(_r.v)::text LIKE '%[]' THEN 'List' ELSE CASE pg_typeof(_r.v)::text WHEN 'integer' THEN 'Int' WHEN 'bigint' THEN 'Int' WHEN 'double precision' THEN 'Float' WHEN 'numeric' THEN 'Float' WHEN 'boolean' THEN 'Bool' WHEN 'text' THEN 'String' WHEN 'character varying' THEN 'String' WHEN 'unknown' THEN 'String' WHEN 'interval' THEN 'Duration' WHEN 'date' THEN 'DateTime' WHEN 'timestamp without time zone' THEN 'DateTime' WHEN 'timestamp with time zone' THEN 'DateTime' ELSE 'Tuple' END END FROM (SELECT (SELECT MIN(v) FROM UNNEST(ARRAY[date_trunc('day', CAST(elo_now('UTC') AS timestamp)), date_trunc('day', CAST(elo_now('UTC') AS timestamp)) - INTERVAL 'P1D']) AS v) AS v OFFSET 0) AS _r) = 'DateTime' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT MIN(v) FROM UNNEST(ARRAY[date_trunc('day', CAST(elo_now('UTC') AS timestamp)), date_trunc('day', CAST(elo_now('UTC') AS timestamp)) - INTERVAL 'P1D']) AS v) IS NOT DISTINCT FROM date_trunc('day', CAST(elo_now('UTC') AS timestamp)) - INTERVAL 'P1D' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END



CASE WHEN LEAST(3, 7) = 3 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN LEAST(7, 3) = 3 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN LEAST(-5, 2) = -5 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN LEAST(4, 4) = 4 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN LEAST(2.5::double precision, 1.5::double precision) = 1.5::double precision THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN LEAST(1, 2.5::double precision) = 1 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END



CASE WHEN LEAST('a', 'b') = 'a' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN LEAST('b', 'a') = 'a' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
