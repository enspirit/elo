CASE WHEN ARRAY[1, 2, 3] = ARRAY[1, 2, 3] THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN ARRAY[1] = ARRAY[1] THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (jsonb_build_object('a', 1, 'b', 2)->>'a')::numeric = 1 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (jsonb_build_object('a', 1)->>'a')::numeric = 1 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (SELECT (SELECT v_x * v_y FROM (SELECT 3 AS v_y) AS _let) FROM (SELECT 2 AS v_x) AS _let) = 6 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (SELECT v_x * 2 FROM (SELECT 2 AS v_x) AS _let) = 4 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END

