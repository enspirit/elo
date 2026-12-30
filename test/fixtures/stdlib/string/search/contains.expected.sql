CASE WHEN (elo_position('hello world', 'lo wo') > 0) THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (elo_position('hello world', 'hello') > 0) THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (elo_position('hello world', 'xyz') > 0) IS NOT TRUE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
