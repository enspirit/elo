





CASE WHEN elo_round(3.14159::double precision, 2) = 3.14::double precision THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_round(3.14159::double precision, 4) = 3.1416::double precision THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_round(2.5::double precision, 0) = 3 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_round(0.797381::double precision, 4) = 0.7974::double precision THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_round(271.6954::double precision, 2) = 271.7::double precision THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_round(103.125::double precision, 2) = 103.13::double precision THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_round(2.675::double precision, 2) = 2.68::double precision THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_round(1.0::double precision / 3, 3) = 0.333::double precision THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_round(123.456::double precision, 1) = 123.5::double precision THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_round(123.456::double precision, 0) = 123 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END


CASE WHEN elo_round(-3.14159::double precision, 2) = -3.14::double precision THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_round(-2.5::double precision, 0) = -3 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_round(-0.125::double precision, 2) = -0.13::double precision THEN TRUE ELSE elo_assertion_failed('Assertion failed') END


CASE WHEN elo_round(42, 2) = 42 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_round(7, 0) = 7 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
