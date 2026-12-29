CASE WHEN lower(tstzrange(TIMESTAMP '2024-01-15 10:00:00', TIMESTAMP '2024-01-15 18:00:00')) = TIMESTAMP '2024-01-15 10:00:00' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN upper(tstzrange(TIMESTAMP '2024-01-15 10:00:00', TIMESTAMP '2024-01-15 18:00:00')) = TIMESTAMP '2024-01-15 18:00:00' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
