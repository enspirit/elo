


CASE WHEN (elo_position(elo_repeat('a', 9000000), 'b') > 0) = FALSE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (elo_position(elo_repeat('a', 9000000), elo_repeat('a', 9000000)) > 0) = TRUE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (elo_position(elo_repeat('a', 10), elo_repeat('a', 100000)) > 0) = FALSE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (elo_position('hello', '') > 0) = TRUE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (elo_position('', '') > 0) = TRUE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (elo_position('', 'a') > 0) = FALSE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (elo_position('a.c', '.') > 0) = TRUE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (elo_position('abc', '.') > 0) = FALSE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (NULLIF(elo_position('hello', 'l'), 0) - 1) = 2 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (NULLIF(elo_position('hello', ''), 0) - 1) = 0 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN ((NULLIF(elo_position('hello', 'z'), 0) - 1) IS NULL) = TRUE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (NULLIF(elo_position('été', 'é'), 0) - 1) = 0 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (NULLIF(elo_position('un été', 'té'), 0) - 1) = 4 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_replace('abab', 'ab', 'x') = 'xab' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_replace('abab', 'z', 'x') = 'abab' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_replace('abab', '', 'x') = 'xabab' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_replace('a.b', '.', '$&') = 'a$&b' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_replace_all('abab', 'ab', 'x') = 'xx' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_replace_all('aaa', 'aa', 'b') = 'ba' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_replace_all('abab', 'z', 'x') = 'abab' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_replace_all('abab', 'ab', '') = '' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_replace_all('', 'ab', 'x') = '' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN LENGTH(elo_replace_all(elo_repeat('a', 1000), 'a', elo_repeat('b', 10000))) = 10000000 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_split('a--b', '--') = ARRAY['a', 'b'] THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_split('a.b', '.') = ARRAY['a', 'b'] THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_join(ARRAY['a', 'b', 'c'], '-') = 'a-b-c' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_join(ARRAY[1, 2, 3], '') = '123' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_join(elo_split('abc', ''), '') = 'abc' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN LENGTH(elo_join(ARRAY['a', 'b'], elo_repeat('x', 9999998))) = 10000000 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
