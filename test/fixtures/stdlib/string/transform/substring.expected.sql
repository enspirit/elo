CASE WHEN elo_substring('hello', 0, 2) = 'he' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_substring('hello', 1, 3) = 'ell' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_substring('hello world', 6, 5) = 'world' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_substring('hello', 2, 100) = 'llo' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
