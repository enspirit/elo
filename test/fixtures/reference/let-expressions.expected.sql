CASE WHEN (SELECT v_x FROM (SELECT 12 AS v_x) AS _let) = 12 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT (SELECT CAST(v_x AS bigint) + v_y FROM (SELECT 13 AS v_y) AS _let) FROM (SELECT 12 AS v_x) AS _let) = 25 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT (SELECT CAST(v_x AS bigint) + v_y FROM (SELECT 3 AS v_y) AS _let) FROM (SELECT 5 AS v_x) AS _let) = 8 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT (SELECT CAST(v_x AS bigint) * v_y FROM (SELECT 3 AS v_y) AS _let) FROM (SELECT 2 AS v_x) AS _let) = 6 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT (SELECT CAST(v_a AS bigint) + v_b FROM (SELECT 20 AS v_b) AS _let) FROM (SELECT 10 AS v_a) AS _let) = 30 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT (SELECT v_b FROM (SELECT CAST(v_a AS bigint) * 2 AS v_b) AS _let) FROM (SELECT 5 AS v_a) AS _let) = 10 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT (SELECT (SELECT v_z FROM (SELECT CAST(v_y AS bigint) + 1 AS v_z) AS _let) FROM (SELECT CAST(v_x AS bigint) + 1 AS v_y) AS _let) FROM (SELECT 2 AS v_x) AS _let) = 4 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT (SELECT v_x__2 FROM (SELECT 2 AS v_x__2) AS _let) FROM (SELECT 1 AS v_x) AS _let) = 2 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT CAST(v_x AS bigint) + (SELECT v_x__2 FROM (SELECT 5 AS v_x__2) AS _let) FROM (SELECT 10 AS v_x) AS _let) = 15 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END

CASE WHEN (SELECT (SELECT v_x__2 FROM (SELECT CAST(v_x AS bigint) + 1 AS v_x__2) AS _let) FROM (SELECT 1 AS v_x) AS _let) = 2 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT CAST((SELECT v_x__2 FROM (SELECT 5 AS v_x__2) AS _let) AS bigint) + v_x FROM (SELECT 10 AS v_x) AS _let) = 15 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT (SELECT (SELECT v_y FROM (SELECT v_x__2 AS v_y) AS _let) FROM (SELECT CAST(v_x AS bigint) * 2 AS v_x__2) AS _let) FROM (SELECT 1 AS v_x) AS _let) = 2 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT CAST((SELECT v_x__2 FROM (SELECT CAST(v_x AS bigint) + 1 AS v_x__2) AS _let) AS bigint) + v_x FROM (SELECT 1 AS v_x) AS _let) = 3 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT v_a FROM (SELECT CAST((SELECT v_a__2 FROM (SELECT 1 AS v_a__2) AS _let) AS bigint) + 1 AS v_a) AS _let) = 2 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT (SELECT CAST(v_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxa AS bigint) + CAST(v_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxb AS bigint) * 10 FROM (SELECT 2 AS v_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxb) AS _let) FROM (SELECT 1 AS v_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxa) AS _let) = 21 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
