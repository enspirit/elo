




CASE WHEN -(-1) = 1 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN -(-1) = 1 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (SELECT -(-v_x) FROM (SELECT 5 AS v_x) AS _let) = 5 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (SELECT -(-v_x) FROM (SELECT 5 AS v_x) AS _let) = 5 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (SELECT +(+v_x) FROM (SELECT 5 AS v_x) AS _let) = 5 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN TRUE OR -(-5) > 0 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
