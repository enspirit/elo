CASE WHEN (ARRAY[1, 2, 3])[1] = 1 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (('{}'::text[])[1] IS NULL) = TRUE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
