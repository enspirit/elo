CASE WHEN elo_replace('hello world', 'world', 'there') = 'hello there' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_replace('abab', 'ab', 'x') = 'xab' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_replace_all('abab', 'ab', 'x') = 'xx' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_replace('a.b.c', '.', 'X') = 'aXb.c' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_replace_all('a.b.c', '.', 'X') = 'aXbXc' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_replace('1+1', '+', '-') = '1-1' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_replace_all('a(b)c', '(', '[') = 'a[b)c' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
