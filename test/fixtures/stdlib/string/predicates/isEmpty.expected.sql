CASE WHEN (LENGTH('') = 0) THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN NOT (LENGTH('hello') = 0) THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
