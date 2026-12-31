



CASE WHEN (SELECT (SELECT v_s FROM (SELECT elo_concat(v_s, 'X') AS v_r OFFSET 0) AS _let) FROM (SELECT 'ab' AS v_s OFFSET 0) AS _let) = 'ab' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT elo_concat(v_s, 'X') FROM (SELECT 'ab' AS v_s OFFSET 0) AS _let) = 'abX' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
