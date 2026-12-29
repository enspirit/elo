CASE WHEN elo_concat('hello', ' world') = 'hello world' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_concat('', 'test') = 'test' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_cat(elo_cat('hello', ' '), 'world') = 'hello world' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_repeat('hi', 3) = 'hihihi' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_repeat('hi', 3) = 'hihihi' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_repeat('ab', 2) = 'abab' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_repeat('', 5) = '' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_repeat('x', 0) = '' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
