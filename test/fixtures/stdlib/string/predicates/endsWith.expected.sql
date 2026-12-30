CASE WHEN starts_with(REVERSE('hello world'), REVERSE('world')) THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN NOT starts_with(REVERSE('hello world'), REVERSE('hello')) THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
