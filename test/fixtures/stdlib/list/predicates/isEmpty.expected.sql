CASE WHEN (COALESCE(CARDINALITY('{}'::text[]), 0) = 0) = TRUE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (COALESCE(CARDINALITY(ARRAY[1]), 0) = 0) = FALSE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
