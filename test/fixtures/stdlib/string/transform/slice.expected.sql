CASE WHEN elo_slice('hello', 0, 2) = 'he' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_slice('hello', 1, 3) = 'el' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_slice('hello world', 6, 11) = 'world' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_slice('hello', 2, 100) = 'llo' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_slice('hello', 0, 0) = '' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
