



CASE WHEN (SELECT (SELECT v_s FROM (SELECT CONCAT(v_s, 'X') AS v_r) AS _let) FROM (SELECT 'ab' AS v_s) AS _let) = 'ab' THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (SELECT CONCAT(v_s, 'X') FROM (SELECT 'ab' AS v_s) AS _let) = 'abX' THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
