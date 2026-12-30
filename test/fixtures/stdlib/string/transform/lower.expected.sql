CASE WHEN LOWER('WORLD') = 'world' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN LOWER('MiXeD') = 'mixed' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN LOWER(elo_cat(elo_cat('HELLO', ' '), 'WORLD')) = 'hello world' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
