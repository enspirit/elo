CASE WHEN (SELECT ARRAY_AGG(v ORDER BY v) FROM UNNEST(ARRAY[3, 1, 4, 1, 5]) AS v) = ARRAY[1, 1, 3, 4, 5] THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT ARRAY_AGG(v ORDER BY v) FROM UNNEST(ARRAY['banana', 'apple', 'cherry']) AS v) = ARRAY['apple', 'banana', 'cherry'] THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (COALESCE((SELECT ARRAY_AGG(v ORDER BY v) FROM UNNEST('{}'::text[]) AS v), '{}'::text[]) IS NOT NULL AND CARDINALITY(COALESCE((SELECT ARRAY_AGG(v ORDER BY v) FROM UNNEST('{}'::text[]) AS v), '{}'::text[])) = 0) THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT ARRAY_AGG(v ORDER BY v) FROM UNNEST(ARRAY[1]) AS v) = ARRAY[1] THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
