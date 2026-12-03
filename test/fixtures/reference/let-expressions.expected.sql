CASE WHEN (SELECT v_x FROM (SELECT 12 AS v_x) AS _let) = 12 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (SELECT (SELECT v_x + v_y FROM (SELECT 13 AS v_y) AS _let) FROM (SELECT 12 AS v_x) AS _let) = 25 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (SELECT (SELECT v_x + v_y FROM (SELECT 3 AS v_y) AS _let) FROM (SELECT 5 AS v_x) AS _let) = 8 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (SELECT (SELECT v_x * v_y FROM (SELECT 3 AS v_y) AS _let) FROM (SELECT 2 AS v_x) AS _let) = 6 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (SELECT (SELECT v_a + v_b FROM (SELECT 20 AS v_b) AS _let) FROM (SELECT 10 AS v_a) AS _let) = 30 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (SELECT (SELECT v_b FROM (SELECT v_a * 2 AS v_b) AS _let) FROM (SELECT 5 AS v_a) AS _let) = 10 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (SELECT (SELECT (SELECT v_z FROM (SELECT v_y + 1 AS v_z) AS _let) FROM (SELECT v_x + 1 AS v_y) AS _let) FROM (SELECT 2 AS v_x) AS _let) = 4 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (SELECT (SELECT v_x__2 FROM (SELECT 2 AS v_x__2) AS _let) FROM (SELECT 1 AS v_x) AS _let) = 2 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (SELECT v_x + (SELECT v_x__2 FROM (SELECT 5 AS v_x__2) AS _let) FROM (SELECT 10 AS v_x) AS _let) = 15 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END

CASE WHEN (SELECT (SELECT v_x__2 FROM (SELECT v_x + 1 AS v_x__2) AS _let) FROM (SELECT 1 AS v_x) AS _let) = 2 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (SELECT (SELECT v_x__2 FROM (SELECT 5 AS v_x__2) AS _let) + v_x FROM (SELECT 10 AS v_x) AS _let) = 15 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (SELECT (SELECT (SELECT v_y FROM (SELECT v_x__2 AS v_y) AS _let) FROM (SELECT v_x * 2 AS v_x__2) AS _let) FROM (SELECT 1 AS v_x) AS _let) = 2 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (SELECT (SELECT v_x__2 FROM (SELECT v_x + 1 AS v_x__2) AS _let) + v_x FROM (SELECT 1 AS v_x) AS _let) = 3 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (SELECT v_a FROM (SELECT (SELECT v_a__2 FROM (SELECT 1 AS v_a__2) AS _let) + 1 AS v_a) AS _let) = 2 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
