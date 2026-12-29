CASE WHEN UPPER('hello') = 'HELLO' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN UPPER('MiXeD') = 'MIXED' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN UPPER(elo_cat(elo_cat('hello', ' '), 'world')) = 'HELLO WORLD' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
