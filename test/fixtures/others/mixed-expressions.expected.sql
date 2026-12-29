CASE WHEN 100 * 1.1::double precision > 100 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN CAST(10 AS bigint) * 5 - 10 = 40 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN 75 >= 50 AND 75 <= 100 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN 50 > 0 AND (TRUE OR 50 < 1000) THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
