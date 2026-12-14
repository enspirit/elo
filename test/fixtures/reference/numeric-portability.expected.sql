












CASE WHEN ((-987654321 % 2147483647) + 2147483647) % 2147483647 = 1159829326 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN ((-9007199254740991 % 2147483647) + 2147483647) % 2147483647 = 2143289344 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN ((9007199254740991 % 46341) + 46341) % 46341 = 7438 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END


CASE WHEN ((CAST(2147483646 AS bigint) * 40503 % 2147483647) + 2147483647) % 2147483647 = 2147443144 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (((CAST(46339 AS bigint) * 46340 + 2147483646) % 2147483647) + 2147483647) % 2147483647 = 2147349259 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END


CASE WHEN FLOOR(9007199254740991::double precision / 2147483647) = 4194304 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN FLOOR(-0.5::double precision) = -1 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END


CASE WHEN POWER(CAST(2 AS double precision), 0.5::double precision) = 1.4142135623730951::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN POWER(CAST(12345.678::double precision AS double precision), 0.5::double precision) = 111.11110655555547::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
