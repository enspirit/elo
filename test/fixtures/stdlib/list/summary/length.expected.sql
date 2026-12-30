CASE WHEN COALESCE(CARDINALITY(ARRAY[1, 2, 3]), 0) = 3 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN COALESCE(CARDINALITY('{}'::text[]), 0) = 0 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
