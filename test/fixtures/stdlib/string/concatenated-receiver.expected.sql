








CASE WHEN starts_with('ab' || 'cd', 'abc') = TRUE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN starts_with(REVERSE('ab' || 'cd'), REVERSE('bcd')) = TRUE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (elo_position('ab' || 'cd', 'bc') > 0) = TRUE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (NULLIF(elo_position('ab' || 'cd', 'c'), 0) - 1) = 2 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN CONCAT('ab' || 'cd', 'e') = 'abcde' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN SUBSTRING('ab' || 'cd' FROM 1 + 1 FOR 2) = 'bc' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT SUBSTRING(_r.s FROM _r.a + 1 FOR (_r.b) - (_r.a)) FROM (SELECT 'ab' || 'cd' AS s, 1 AS a, 3 AS b) AS _r) = 'bc' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_replace('ab' || 'cd', 'c', 'Z') = 'abZd' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_replace_all('ab' || 'cdc', 'c', 'Z') = 'abZdZ' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_lpad('a' || 'b', 4, '0') = '00ab' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_rpad('a' || 'b', 4, '0') = 'ab00' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_split('a,' || 'b', ',') = ARRAY['a', 'b'] THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN REVERSE('ab' || 'cd') = 'dcba' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (LENGTH('a' || 'b') = 0) = FALSE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (LENGTH(TRIM(' ' || ' ')) = 0) = TRUE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN LENGTH('ab' || 'cd') = 4 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN UPPER('ab' || 'cd') = 'ABCD' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
