CASE WHEN starts_with('hello world', 'hello') THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN starts_with('hello world', 'world') IS NOT TRUE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
