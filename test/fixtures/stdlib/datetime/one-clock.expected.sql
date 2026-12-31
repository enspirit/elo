








CASE WHEN (SELECT date_trunc('day', CAST(v_t AS timestamp)) IS NOT DISTINCT FROM elo_today('UTC') FROM (SELECT elo_now('UTC') AS v_t OFFSET 0) AS _let) THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT elo_date(v_t, 'UTC') IS NOT DISTINCT FROM elo_today('UTC') FROM (SELECT elo_now('UTC') AS v_t OFFSET 0) AS _let) THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN EXTRACT(DAY FROM elo_now('UTC')) IS NOT DISTINCT FROM EXTRACT(DAY FROM elo_today('UTC')) THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN EXTRACT(MONTH FROM elo_now('UTC')) IS NOT DISTINCT FROM EXTRACT(MONTH FROM elo_today('UTC')) THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN EXTRACT(YEAR FROM elo_now('UTC')) IS NOT DISTINCT FROM EXTRACT(YEAR FROM elo_today('UTC')) THEN TRUE ELSE elo_assertion_failed('Assertion failed') END



CASE WHEN (SELECT (EXTRACT(EPOCH FROM v_t - date_trunc('day', CAST(v_t AS timestamp))) / 3600.0) >= EXTRACT(HOUR FROM v_t) FROM (SELECT elo_now('UTC') AS v_t OFFSET 0) AS _let) THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT (EXTRACT(EPOCH FROM v_t - date_trunc('day', CAST(v_t AS timestamp))) / 3600.0) < CAST(EXTRACT(HOUR FROM v_t) AS bigint) + 1 FROM (SELECT elo_now('UTC') AS v_t OFFSET 0) AS _let) THEN TRUE ELSE elo_assertion_failed('Assertion failed') END


CASE WHEN (SELECT (EXTRACT(EPOCH FROM v_t - date_trunc('day', CAST(v_t AS timestamp))) / 60.0) >= CAST(EXTRACT(HOUR FROM v_t) AS bigint) * 60 + EXTRACT(MINUTE FROM v_t) FROM (SELECT elo_now('UTC') AS v_t OFFSET 0) AS _let) THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT (EXTRACT(EPOCH FROM v_t - date_trunc('day', CAST(v_t AS timestamp))) / 60.0) < CAST(EXTRACT(HOUR FROM v_t) AS bigint) * 60 + EXTRACT(MINUTE FROM v_t) + 1 FROM (SELECT elo_now('UTC') AS v_t OFFSET 0) AS _let) THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
