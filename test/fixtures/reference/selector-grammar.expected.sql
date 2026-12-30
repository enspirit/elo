CASE WHEN starts_with(REVERSE('abc@evil.com'), REVERSE('%')) = FALSE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN starts_with(REVERSE('abc'), REVERSE('_c')) = FALSE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN starts_with(REVERSE('abc'), REVERSE('%')) = FALSE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN starts_with(REVERSE('a%c'), REVERSE('%c')) THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN starts_with(REVERSE('abc'), REVERSE('bc')) THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN starts_with(REVERSE(E'a\\c'), REVERSE(E'\\c')) THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN starts_with('abc', '%') = FALSE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN starts_with('abc', 'ab') THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (elo_position('abc', '%') > 0) = FALSE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_datetime('2024-01-01T10:00:00+02:00', 'UTC') = TIMESTAMP '2024-01-01 08:00:00' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_datetime('2024-01-01T10:00:00Z', 'UTC') = TIMESTAMP '2024-01-01 10:00:00' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_datetime('2024-01-01T10:00:00', 'UTC') = TIMESTAMP '2024-01-01 10:00:00' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_datetime('2024-01-01', 'UTC') = TIMESTAMP '2024-01-01 00:00:00' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_duration('P1W2D') = INTERVAL 'P9D' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_duration('PT36H') = INTERVAL 'P1DT12H' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_duration('P1DT2H3M4.5S') = INTERVAL 'P1DT2H3M4.5S' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN TRUNC(2.7::double precision)::INTEGER = 2 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN TRUNC(-2.7::double precision)::INTEGER = -2 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN TRUNC(3.5::double precision)::INTEGER = 3 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_int(' 12 ') = 12 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_int('-12') = -12 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_float('1e3') = 1000.0::double precision THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_float(' 2.5 ') = 2.5::double precision THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_bool('true') THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_bool('false') = FALSE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN TRUE /* assertFails not supported in SQL */ THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN TRUE /* assertFails not supported in SQL */ THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN TRUE /* assertFails not supported in SQL */ THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN TRUE /* assertFails not supported in SQL */ THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN TRUE /* assertFails not supported in SQL */ THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_float('1.') = 1.0::double precision THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_float('1.e2') = 100.0::double precision THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_float('.5e1') = 5.0::double precision THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_float('0012.50') = 12.5::double precision THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
