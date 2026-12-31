CASE WHEN COALESCE((SELECT SUM(v) FROM UNNEST(ARRAY[1, 2, 3]) AS v), 0) = 6 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN COALESCE((SELECT SUM(v) FROM UNNEST('{}'::double precision[]) AS v), 0) = 0 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN COALESCE((SELECT SUM(v) FROM UNNEST(ARRAY[1.5::double precision, 2.5::double precision]) AS v), 0) = 4.0::double precision THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT COALESCE(_r.i || (SELECT STRING_AGG(v, '') FROM UNNEST(ARRAY['a', 'b']) AS v), _r.i) FROM (SELECT '' AS i OFFSET 0) AS _r) = 'ab' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT COALESCE(_r.i || (SELECT STRING_AGG(v, '') FROM UNNEST('{}'::text[]) AS v), _r.i) FROM (SELECT '' AS i OFFSET 0) AS _r) = '' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT COALESCE(_r.i + (SELECT SUM(v) FROM UNNEST(ARRAY[1, 2, 3]) AS v), _r.i) FROM (SELECT 10 AS i OFFSET 0) AS _r) = 16 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT COALESCE(_r.i + (SELECT SUM(v) FROM UNNEST(ARRAY[INTERVAL 'P1D', INTERVAL 'P2D']) AS v), _r.i) FROM (SELECT INTERVAL 'P0D' AS i OFFSET 0) AS _r) = INTERVAL 'P3D' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END




CASE WHEN (SELECT COALESCE(_r.i + (SELECT SUM(v) FROM UNNEST(ARRAY[1.5::double precision, 2.5::double precision]) AS v), _r.i) FROM (SELECT 1.0::double precision AS i OFFSET 0) AS _r) = 5.0::double precision THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT COALESCE(_r.i + (SELECT SUM(v) FROM UNNEST('{}'::double precision[]) AS v), _r.i) FROM (SELECT 1.0::double precision AS i OFFSET 0) AS _r) = 1.0::double precision THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT COALESCE(_r.i + (SELECT SUM(v) FROM UNNEST('{}'::integer[]) AS v), _r.i) FROM (SELECT 10 AS i OFFSET 0) AS _r) = 10 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT COALESCE(_r.i + (SELECT SUM(v) FROM UNNEST(ARRAY[INTERVAL 'P1D']) AS v), _r.i) FROM (SELECT INTERVAL 'P1D' AS i OFFSET 0) AS _r) = INTERVAL 'P2D' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT COALESCE(_r.i + (SELECT SUM(v) FROM UNNEST('{}'::interval[]) AS v), _r.i) FROM (SELECT INTERVAL 'P1D' AS i OFFSET 0) AS _r) = INTERVAL 'P1D' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT COALESCE(_r.i || (SELECT STRING_AGG(v, '') FROM UNNEST(ARRAY['a']) AS v), _r.i) FROM (SELECT 'x' AS i OFFSET 0) AS _r) = 'xa' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
