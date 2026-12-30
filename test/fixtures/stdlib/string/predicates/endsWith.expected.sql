CASE WHEN starts_with(REVERSE('hello world'), REVERSE('world')) THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN starts_with(REVERSE('hello world'), REVERSE('hello')) IS NOT TRUE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
