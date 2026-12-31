CASE WHEN elo_cat_list(ARRAY[1, 2], ARRAY[3, 4]) = ARRAY[1, 2, 3, 4] THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_cat_list(elo_cat_list(ARRAY[1], ARRAY[2]), ARRAY[3]) = ARRAY[1, 2, 3] THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_cat_list('{}'::integer[], ARRAY[1, 2]) = ARRAY[1, 2] THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN ('{}'::text[] IS NOT NULL AND CARDINALITY('{}'::text[]) = 0) THEN TRUE ELSE elo_assertion_failed('Assertion failed') END





CASE WHEN elo_cat_list(ARRAY[1], ARRAY[2, 3]) = ARRAY[1, 2, 3] THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_cat_list(ARRAY[1, 2, 3], ARRAY[4]) = ARRAY[1, 2, 3, 4] THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_cat_list(ARRAY[1, 2], '{}'::integer[]) = ARRAY[1, 2] THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (elo_cat_list('{}'::text[], '{}'::text[]) IS NOT NULL AND CARDINALITY(elo_cat_list('{}'::text[], '{}'::text[])) = 0) THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN ARRAY[1, 2] = ARRAY[1, 2] THEN TRUE ELSE elo_assertion_failed('Assertion failed') END


CASE WHEN elo_cat_list(ARRAY['a'], ARRAY['b', 'c']) = ARRAY['a', 'b', 'c'] THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT ARRAY_AGG(elem) FROM UNNEST(ARRAY[1, 2]) AS elem) = ARRAY[1, 2] THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN COALESCE((SELECT ARRAY_AGG(elem) FROM UNNEST((SELECT v_x FROM (SELECT ARRAY[ARRAY[1], ARRAY[2]] AS v_x OFFSET 0) AS _let)) AS elem), (SELECT v_x FROM (SELECT ARRAY[ARRAY[1], ARRAY[2]] AS v_x OFFSET 0) AS _let)) = ARRAY[1, 2] THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
