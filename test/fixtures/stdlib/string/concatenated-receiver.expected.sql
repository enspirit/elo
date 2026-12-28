








CASE WHEN starts_with('ab' || 'cd', 'abc') = TRUE THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN starts_with(REVERSE('ab' || 'cd'), REVERSE('bcd')) = TRUE THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (POSITION('bc' IN 'ab' || 'cd') > 0) = TRUE THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (NULLIF(POSITION('c' IN 'ab' || 'cd'), 0) - 1) = 2 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN CONCAT('ab' || 'cd', 'e') = 'abcde' THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN SUBSTRING('ab' || 'cd' FROM 1 + 1 FOR 2) = 'bc' THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (SELECT SUBSTRING(_r.s FROM _r.a + 1 FOR (_r.b) - (_r.a)) FROM (SELECT 'ab' || 'cd' AS s, 1 AS a, 3 AS b) AS _r) = 'bc' THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (SELECT CASE WHEN POSITION(_r.q IN _r.s) > 0 THEN LEFT(_r.s, POSITION(_r.q IN _r.s) - 1) || _r.p || SUBSTRING(_r.s FROM POSITION(_r.q IN _r.s) + LENGTH(_r.q)) ELSE _r.s END FROM (SELECT 'ab' || 'cd' AS s, 'c' AS q, 'Z' AS p) AS _r) = 'abZd' THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN REPLACE('ab' || 'cdc', 'c', 'Z') = 'abZdZ' THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN elo_lpad('a' || 'b', 4, '0') = '00ab' THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN elo_rpad('a' || 'b', 4, '0') = 'ab00' THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN elo_split('a,' || 'b', ',') = ARRAY['a', 'b'] THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN REVERSE('ab' || 'cd') = 'dcba' THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (LENGTH('a' || 'b') = 0) = FALSE THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (LENGTH(TRIM(' ' || ' ')) = 0) = TRUE THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN LENGTH('ab' || 'cd') = 4 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN UPPER('ab' || 'cd') = 'ABCD' THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
