CASE WHEN (2 = ANY(ARRAY[1, 2, 3])) = TRUE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (4 = ANY(ARRAY[1, 2, 3])) = FALSE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (1 = ANY('{}'::integer[])) = FALSE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN ('b' = ANY(ARRAY['a', 'b', 'c'])) = TRUE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN ('d' = ANY(ARRAY['a', 'b', 'c'])) = FALSE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
