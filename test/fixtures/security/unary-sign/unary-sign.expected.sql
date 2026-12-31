




CASE WHEN -(-1) = 1 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN -(-1) = 1 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT -(-v_x) FROM (SELECT 5 AS v_x OFFSET 0) AS _let) = 5 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT -(-v_x) FROM (SELECT 5 AS v_x OFFSET 0) AS _let) = 5 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT +(+v_x) FROM (SELECT 5 AS v_x OFFSET 0) AS _let) = 5 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN TRUE OR -(-5) > 0 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
