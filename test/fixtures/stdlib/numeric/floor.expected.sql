CASE WHEN FLOOR(3.2::double precision) = 3 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN FLOOR(3.9::double precision) = 3 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN FLOOR(-3.2::double precision) = -4 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN FLOOR(-3.9::double precision) = -4 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN FLOOR(5.0::double precision) = 5 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
