








CASE WHEN starts_with(elo_cat('ab', 'cd'), 'abc') = TRUE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN starts_with(REVERSE(elo_cat('ab', 'cd')), REVERSE('bcd')) = TRUE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (elo_position(elo_cat('ab', 'cd'), 'bc') > 0) = TRUE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (NULLIF(elo_position(elo_cat('ab', 'cd'), 'c'), 0) - 1) = 2 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_concat(elo_cat('ab', 'cd'), 'e') = 'abcde' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_substring(elo_cat('ab', 'cd'), 1, 2) = 'bc' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_slice(elo_cat('ab', 'cd'), 1, 3) = 'bc' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_replace(elo_cat('ab', 'cd'), 'c', 'Z') = 'abZd' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_replace_all(elo_cat('ab', 'cdc'), 'c', 'Z') = 'abZdZ' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_lpad(elo_cat('a', 'b'), 4, '0') = '00ab' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_rpad(elo_cat('a', 'b'), 4, '0') = 'ab00' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_split(elo_cat('a,', 'b'), ',') = ARRAY['a', 'b'] THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN REVERSE(elo_cat('ab', 'cd')) = 'dcba' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (LENGTH(elo_cat('a', 'b')) = 0) = FALSE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (LENGTH(TRIM(elo_cat(' ', ' '))) = 0) = TRUE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN LENGTH(elo_cat('ab', 'cd')) = 4 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN UPPER(elo_cat('ab', 'cd')) = 'ABCD' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
