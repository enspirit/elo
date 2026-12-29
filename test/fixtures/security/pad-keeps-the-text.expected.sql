CASE WHEN elo_lpad('abc', 2, 'x') = 'abc' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_rpad('abc', 2, 'x') = 'abc' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_lpad('abc', 0, 'x') = 'abc' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_rpad('abc', 0, 'x') = 'abc' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_lpad('abc', 5, 'xy') = 'xyabc' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_rpad('abc', 5, 'xy') = 'abcxy' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
