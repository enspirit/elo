CASE WHEN (SELECT AVG(v) FROM UNNEST(ARRAY[1, 2, 3]) AS v) = 2.0::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (SELECT AVG(v) FROM UNNEST(ARRAY[4, 8]) AS v) = 6.0::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (SELECT AVG(v) FROM UNNEST(ARRAY[1.5::double precision, 2.5::double precision]) AS v) = 2.0::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (SELECT AVG(v) FROM UNNEST('{}'::double precision[]) AS v) IS NULL THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
