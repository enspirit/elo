CASE WHEN CASE WHEN TRUE THEN 1 ELSE 2 END = 1 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN CASE WHEN 5 > 3 THEN 'yes' ELSE 'no' END = 'yes' THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN CASE WHEN 1 > 2 THEN 'a' ELSE CASE WHEN 2 > 1 THEN 'b' ELSE 'c' END END = 'b' THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN CASE WHEN 10 > 5 THEN CAST(100 AS bigint) + 1 ELSE CAST(200 AS bigint) - 1 END = 101 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (SELECT CASE WHEN v_x > 5 THEN 'big' ELSE 'small' END FROM (SELECT 10 AS v_x) AS _let) = 'big' THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN CASE WHEN TRUE THEN (SELECT CAST(v_x AS bigint) + 1 FROM (SELECT 1 AS v_x) AS _let) ELSE (SELECT CAST(v_y AS bigint) + 2 FROM (SELECT 2 AS v_y) AS _let) END = 2 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN CASE WHEN TRUE AND TRUE THEN 1 ELSE 0 END = 1 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN CASE WHEN TRUE THEN TRUE ELSE FALSE END THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN CASE WHEN 5 > 3 THEN 10 = 10 ELSE FALSE END THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END




CASE WHEN CAST(1 AS bigint) + CASE WHEN TRUE THEN 10 ELSE 20 END = 11 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN CAST(1 AS bigint) + CASE WHEN FALSE THEN 10 ELSE 20 END = 21 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN CAST(CASE WHEN TRUE THEN 10 ELSE 20 END AS bigint) + 1 = 11 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN CAST(CASE WHEN FALSE THEN 10 ELSE 20 END AS bigint) + 1 = 21 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN CAST(2 AS bigint) * CASE WHEN FALSE THEN 3 ELSE 4 END = 8 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN CAST(CASE WHEN FALSE THEN 3 ELSE 4 END AS bigint) * 2 = 8 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN CAST(10 AS bigint) - CASE WHEN FALSE THEN 3 ELSE 4 END = 6 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN 12::double precision / CASE WHEN FALSE THEN 3 ELSE 4 END = 3 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN 'a' || CASE WHEN FALSE THEN 'b' ELSE 'c' END = 'ac' THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN -CASE WHEN FALSE THEN 3 ELSE 4 END = -4 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN NOT CASE WHEN FALSE THEN TRUE ELSE FALSE END THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN CASE WHEN FALSE THEN 1 ELSE 2 END = 2 AND CASE WHEN TRUE THEN 1 ELSE 2 END = 1 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN CAST(CASE WHEN FALSE THEN 1 ELSE 2 END AS bigint) + CASE WHEN TRUE THEN 10 ELSE 20 END = 12 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (ROUND(((CASE WHEN FALSE THEN 1.26::double precision ELSE 2.34::double precision END) * POWER(10, 1))::numeric) / POWER(10, 1)) = 2.3::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
