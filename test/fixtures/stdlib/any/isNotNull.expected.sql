CASE WHEN (NULL IS NOT NULL) = FALSE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (42 IS NOT NULL) = TRUE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN ('hello' IS NOT NULL) = TRUE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (TRUE IS NOT NULL) = TRUE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN ((NULLIF(POSITION('l' IN 'hello'), 0) - 1) IS NOT NULL) = TRUE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN ((NULLIF(POSITION('x' IN 'hello'), 0) - 1) IS NOT NULL) = FALSE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
