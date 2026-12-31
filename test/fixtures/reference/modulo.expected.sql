











CASE WHEN ((7 % 3) + 3) % 3 = 1 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN ((9 % 3) + 3) % 3 = 0 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN ((0 % 5) + 5) % 5 = 0 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN ((1 % 5) + 5) % 5 = 1 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END


CASE WHEN ((-7 % 3) + 3) % 3 = 2 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN ((-1 % 3) + 3) % 3 = 2 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN ((-3 % 3) + 3) % 3 = 0 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN ((-9 % 5) + 5) % 5 = 1 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END


CASE WHEN ((7 % -3) + -3) % -3 = -2 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN ((1 % -3) + -3) % -3 = -2 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN ((-7 % -3) + -3) % -3 = -1 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN ((-9 % -5) + -5) % -5 = -4 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END


CASE WHEN elo_mod(7.5::double precision, 2) = 1.5::double precision THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_mod(-7.5::double precision, 2) = 0.5::double precision THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_mod(7.5::double precision, -2) = -0.5::double precision THEN TRUE ELSE elo_assertion_failed('Assertion failed') END


CASE WHEN ((-1 % 7) + 7) % 7 = 6 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN ((-8 % 7) + 7) % 7 = 6 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (((CAST(0 AS bigint) - 15) % 7) + 7) % 7 = 6 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END


CASE WHEN CAST(((7 % 3) + 3) % 3 AS bigint) + 10 = 11 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN CAST(((-7 % 3) + 3) % 3 AS bigint) * 2 = 4 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT ((v_n % 3) + 3) % 3 FROM (SELECT -7 AS v_n OFFSET 0) AS _let) = 2 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
