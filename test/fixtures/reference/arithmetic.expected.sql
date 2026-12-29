CASE WHEN CAST(2 AS bigint) + 3 = 5 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN CAST(2 AS bigint) + CAST(3 AS bigint) * 4 = 14 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN POWER(CAST(2 AS double precision), 3) = 8 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN POWER(CAST(2 AS double precision), 3) + 1 = 9 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN ((CAST(5 AS bigint) + 5) * (CAST(10 AS bigint) - 3))::double precision / 2 = 35 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN CAST(-5 AS bigint) + 10 = 5 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN ((10 % 3) + 3) % 3 + 8::double precision / 2 = 5 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
