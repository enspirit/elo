CASE WHEN (LENGTH(TRIM('')) = 0) THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (LENGTH(TRIM('   ')) = 0) THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN NOT (LENGTH(TRIM('hello')) = 0) THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN NOT (LENGTH(TRIM(' hi ')) = 0) THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
