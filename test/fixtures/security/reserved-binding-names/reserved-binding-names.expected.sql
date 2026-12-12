CASE WHEN (SELECT v_class FROM (SELECT 1 AS v_class) AS _let) = 1 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (SELECT v_def FROM (SELECT 2 AS v_def) AS _let) = 2 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (SELECT v_select FROM (SELECT 3 AS v_select) AS _let) = 3 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (SELECT v_order FROM (SELECT 4 AS v_order) AS _let) = 4 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (SELECT v_end FROM (SELECT 5 AS v_end) AS _let) = 5 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (SELECT v_return FROM (SELECT 6 AS v_return) AS _let) = 6 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (SELECT (SELECT v_pass FROM (SELECT CAST(v_lambda AS bigint) + 1 AS v_pass) AS _let) FROM (SELECT 7 AS v_lambda) AS _let) = 8 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
