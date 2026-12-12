CASE WHEN CAST(2 AS bigint) + CAST(3 AS bigint) * 4 = 14 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN CAST(2 AS bigint) + 3 = 5 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN 10 > 5 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
