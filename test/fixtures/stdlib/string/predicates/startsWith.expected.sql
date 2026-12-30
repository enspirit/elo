CASE WHEN starts_with('hello world', 'hello') THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN NOT starts_with('hello world', 'world') THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
