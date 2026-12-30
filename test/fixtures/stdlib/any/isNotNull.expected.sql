CASE WHEN (NULL IS NOT NULL) = FALSE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (42 IS NOT NULL) = TRUE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN ('hello' IS NOT NULL) = TRUE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (TRUE IS NOT NULL) = TRUE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN ((NULLIF(elo_position('hello', 'l'), 0) - 1) IS NOT NULL) = TRUE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN ((NULLIF(elo_position('hello', 'x'), 0) - 1) IS NOT NULL) = FALSE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
