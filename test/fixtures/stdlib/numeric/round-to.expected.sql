





CASE WHEN (ROUND(((3.14159::double precision) * POWER(10, 2))::numeric) / POWER(10, 2)) = 3.14::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (ROUND(((3.14159::double precision) * POWER(10, 4))::numeric) / POWER(10, 4)) = 3.1416::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (ROUND(((2.5::double precision) * POWER(10, 0))::numeric) / POWER(10, 0)) = 3 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (ROUND(((0.797381::double precision) * POWER(10, 4))::numeric) / POWER(10, 4)) = 0.7974::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (ROUND(((271.6954::double precision) * POWER(10, 2))::numeric) / POWER(10, 2)) = 271.7::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (ROUND(((103.125::double precision) * POWER(10, 2))::numeric) / POWER(10, 2)) = 103.13::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (ROUND(((2.675::double precision) * POWER(10, 2))::numeric) / POWER(10, 2)) = 2.68::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (ROUND(((1.0::double precision / 3) * POWER(10, 3))::numeric) / POWER(10, 3)) = 0.333::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (ROUND(((123.456::double precision) * POWER(10, 1))::numeric) / POWER(10, 1)) = 123.5::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (ROUND(((123.456::double precision) * POWER(10, 0))::numeric) / POWER(10, 0)) = 123 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END


CASE WHEN (ROUND(((-3.14159::double precision) * POWER(10, 2))::numeric) / POWER(10, 2)) = -3.14::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (ROUND(((-2.5::double precision) * POWER(10, 0))::numeric) / POWER(10, 0)) = -3 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (ROUND(((-0.125::double precision) * POWER(10, 2))::numeric) / POWER(10, 2)) = -0.13::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END


CASE WHEN (ROUND(((42) * POWER(10, 2))::numeric) / POWER(10, 2)) = 42 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (ROUND(((7) * POWER(10, 0))::numeric) / POWER(10, 0)) = 7 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
