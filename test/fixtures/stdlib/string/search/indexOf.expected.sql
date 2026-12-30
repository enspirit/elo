CASE WHEN (NULLIF(elo_position('hello world', 'world'), 0) - 1) = 6 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (NULLIF(elo_position('hello world', 'o'), 0) - 1) = 4 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN ((NULLIF(elo_position('hello world', 'xyz'), 0) - 1) IS NULL) = TRUE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
