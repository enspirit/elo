








CASE WHEN POWER(2, 10) = 1024 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN POWER(2, 1) = 2 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN POWER(2, 0) = 1 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN POWER(9, 0.5::double precision) = 3 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END

CASE WHEN POWER(2, -1) = 0.5::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN POWER(2, -2) = 0.25::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN POWER(4, -1) = 0.25::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN POWER(10, -3) = 0.001::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END


CASE WHEN CASE WHEN POWER(2, -1) IS NULL THEN 'Null' WHEN pg_typeof(POWER(2, -1))::text LIKE '%[]' THEN 'List' ELSE CASE pg_typeof(POWER(2, -1))::text WHEN 'integer' THEN 'Int' WHEN 'bigint' THEN 'Int' WHEN 'double precision' THEN 'Float' WHEN 'numeric' THEN 'Float' WHEN 'boolean' THEN 'Bool' WHEN 'text' THEN 'String' WHEN 'character varying' THEN 'String' WHEN 'unknown' THEN 'String' WHEN 'interval' THEN 'Duration' WHEN 'date' THEN 'DateTime' WHEN 'timestamp without time zone' THEN 'DateTime' WHEN 'timestamp with time zone' THEN 'DateTime' ELSE 'Tuple' END END = 'Float' THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN CASE WHEN POWER(2, -2) IS NULL THEN 'Null' WHEN pg_typeof(POWER(2, -2))::text LIKE '%[]' THEN 'List' ELSE CASE pg_typeof(POWER(2, -2))::text WHEN 'integer' THEN 'Int' WHEN 'bigint' THEN 'Int' WHEN 'double precision' THEN 'Float' WHEN 'numeric' THEN 'Float' WHEN 'boolean' THEN 'Bool' WHEN 'text' THEN 'String' WHEN 'character varying' THEN 'String' WHEN 'unknown' THEN 'String' WHEN 'interval' THEN 'Duration' WHEN 'date' THEN 'DateTime' WHEN 'timestamp without time zone' THEN 'DateTime' WHEN 'timestamp with time zone' THEN 'DateTime' ELSE 'Tuple' END END = 'Float' THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN POWER(2, -1) IS NULL = FALSE THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END


CASE WHEN POWER(2, -1) + 0.5::double precision = 1 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN POWER(2, -1) * 4 = 2 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (SELECT POWER(2, v_e) FROM (SELECT -1 AS v_e) AS _let) = 0.5::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END






CASE WHEN ROUND((POWER(2, -1))::numeric) = 1 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN ROUND((POWER(2, -2))::numeric) = 0 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN FLOOR(POWER(2, -1)) = 0 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN CEIL(POWER(2, -1)) = 1 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN FLOOR(POWER(2, 10)) = 1024 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN ROUND((POWER(2, 10))::numeric) = 1024 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END



CASE WHEN POWER(2, 3) / 2 = 4 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN POWER(2, 3) / 16 = 0.5::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN POWER(5, 1) / 2 = 2.5::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
