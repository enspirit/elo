CASE WHEN REVERSE('hello') = 'olleh' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN REVERSE('ab') = 'ba' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN REVERSE('') = '' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN REVERSE('a') = 'a' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
