CASE WHEN (SELECT v_class FROM (SELECT 1 AS v_class OFFSET 0) AS _let) = 1 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT v_def FROM (SELECT 2 AS v_def OFFSET 0) AS _let) = 2 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT v_select FROM (SELECT 3 AS v_select OFFSET 0) AS _let) = 3 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT v_order FROM (SELECT 4 AS v_order OFFSET 0) AS _let) = 4 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT v_end FROM (SELECT 5 AS v_end OFFSET 0) AS _let) = 5 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT v_return FROM (SELECT 6 AS v_return OFFSET 0) AS _let) = 6 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT (SELECT v_pass FROM (SELECT CAST(v_lambda AS bigint) + 1 AS v_pass OFFSET 0) AS _let) FROM (SELECT 7 AS v_lambda OFFSET 0) AS _let) = 8 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
