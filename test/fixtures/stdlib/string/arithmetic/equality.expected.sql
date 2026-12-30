CASE WHEN 'hello' = 'hello' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN 'hello world' = 'hello world' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN '' = '' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN 'test123' = 'test123' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN 'a' <> 'b' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
