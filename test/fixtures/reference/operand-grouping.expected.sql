CASE WHEN ((7 % (CAST(2 AS bigint) * 3)) + CAST(2 AS bigint) * 3) % (CAST(2 AS bigint) * 3) = 1 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN ((7 % (CAST(2 AS bigint) + 3)) + (CAST(2 AS bigint) + 3)) % (CAST(2 AS bigint) + 3) = 2 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN ((TRUE OR FALSE) IS NULL) = FALSE THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN ((FALSE OR TRUE) IS NULL) = FALSE THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (TRUE AND FALSE) IS NOT NULL THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN ((NOT TRUE) = TRUE) = FALSE THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN ((CAST(5 AS bigint) + 5) * (CAST(10 AS bigint) - 3))::DOUBLE PRECISION / 2 = 35.0::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN DATE '2026-01-31' + (INTERVAL 'P1M' + INTERVAL 'P1M') = DATE '2026-03-31' THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN CAST(10 AS bigint) - (CAST(4 AS bigint) - 3) = 9 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN CAST(2 AS bigint) * (CAST(3 AS bigint) + 4) = 14 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN -(CAST(2 AS bigint) + 3) = -5 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (1 < 2) = (2 < 3) THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
