CASE WHEN ABS(5) = 5 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN ABS(-5) = 5 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN ABS(0) = 0 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN ABS(-3.14::double precision) = 3.14::double precision THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN ABS(3.14::double precision) = 3.14::double precision THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
