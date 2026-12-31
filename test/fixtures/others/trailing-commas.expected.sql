CASE WHEN ARRAY[1, 2, 3] = ARRAY[1, 2, 3] THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN ARRAY[1] = ARRAY[1] THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (jsonb_build_object('a', 1, 'b', 2)->>'a')::numeric = 1 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (jsonb_build_object('a', 1)->>'a')::numeric = 1 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT (SELECT CAST(v_x AS bigint) * v_y FROM (SELECT 3 AS v_y OFFSET 0) AS _let) FROM (SELECT 2 AS v_x OFFSET 0) AS _let) = 6 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT CAST(v_x AS bigint) * 2 FROM (SELECT 2 AS v_x OFFSET 0) AS _let) = 4 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END

