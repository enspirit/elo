CASE WHEN (ARRAY[1, 2, 3])[CARDINALITY(ARRAY[1, 2, 3])] = 3 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (('{}'::text[])[CARDINALITY('{}'::text[])] IS NULL) = TRUE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
