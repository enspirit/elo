CASE WHEN elo_lpad('42', 5, '0') = '00042' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_rpad('hi', 5, '.') = 'hi...' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
