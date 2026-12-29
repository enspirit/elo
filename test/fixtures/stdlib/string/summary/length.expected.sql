CASE WHEN LENGTH('hello') = 5 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN LENGTH('') = 0 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN LENGTH('abc def') = 7 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN LENGTH(elo_cat('ab', 'cd')) = 4 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
