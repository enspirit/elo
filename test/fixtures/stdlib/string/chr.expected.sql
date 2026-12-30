CASE WHEN CHR(65) = 'A' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN CHR(98) = 'b' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN CHR(10) = E'\n' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN LENGTH(CHR(160)) = 1 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN CHR(160) IS DISTINCT FROM ' ' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
