CASE WHEN (POSITION('lo wo' IN 'hello world') > 0) THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (POSITION('hello' IN 'hello world') > 0) THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN NOT (POSITION('xyz' IN 'hello world') > 0) THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
