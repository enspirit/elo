CASE WHEN (SELECT SUBSTRING(_r.s FROM _r.a + 1 FOR (_r.b) - (_r.a)) FROM (SELECT 'hello' AS s, 0 AS a, 2 AS b) AS _r) = 'he' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT SUBSTRING(_r.s FROM _r.a + 1 FOR (_r.b) - (_r.a)) FROM (SELECT 'hello' AS s, 1 AS a, 3 AS b) AS _r) = 'el' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT SUBSTRING(_r.s FROM _r.a + 1 FOR (_r.b) - (_r.a)) FROM (SELECT 'hello world' AS s, 6 AS a, 11 AS b) AS _r) = 'world' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT SUBSTRING(_r.s FROM _r.a + 1 FOR (_r.b) - (_r.a)) FROM (SELECT 'hello' AS s, 2 AS a, 100 AS b) AS _r) = 'llo' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT SUBSTRING(_r.s FROM _r.a + 1 FOR (_r.b) - (_r.a)) FROM (SELECT 'hello' AS s, 0 AS a, 0 AS b) AS _r) = '' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
