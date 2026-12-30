CASE WHEN (LENGTH('') = 0) THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (LENGTH('hello') = 0) IS NOT TRUE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
