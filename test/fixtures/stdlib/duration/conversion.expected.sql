CASE WHEN (EXTRACT(EPOCH FROM INTERVAL 'P1D') / 86400.0) = 1.0::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (EXTRACT(EPOCH FROM INTERVAL 'P1D') / 3600.0) = 24.0::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (EXTRACT(EPOCH FROM INTERVAL 'P1D') / 60.0) = 1440.0::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN EXTRACT(EPOCH FROM INTERVAL 'P1D') = 86400.0::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (EXTRACT(EPOCH FROM INTERVAL 'PT1H') / 60.0) = 60.0::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN EXTRACT(EPOCH FROM INTERVAL 'PT1H') = 3600.0::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (EXTRACT(EPOCH FROM INTERVAL 'PT1H') / 3600.0) = 1.0::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (EXTRACT(EPOCH FROM INTERVAL 'P7D') / 86400.0) = 7.0::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (EXTRACT(EPOCH FROM INTERVAL 'PT30M') / 3600.0) = 0.5::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (EXTRACT(EPOCH FROM INTERVAL 'P7D') / 604800.0) = 1.0::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (EXTRACT(EPOCH FROM INTERVAL 'P14D') / 604800.0) = 2.0::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (EXTRACT(EPOCH FROM INTERVAL 'P365D') / 2629800.0) > 11.9::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (EXTRACT(EPOCH FROM INTERVAL 'P365D') / 2629800.0) < 12.1::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (EXTRACT(EPOCH FROM INTERVAL 'P365D') / 31557600.0) > 0.99::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (EXTRACT(EPOCH FROM INTERVAL 'P365D') / 31557600.0) < 1.01::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (EXTRACT(EPOCH FROM INTERVAL 'P90D') / 7889400.0) > 0.98::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (EXTRACT(EPOCH FROM INTERVAL 'P90D') / 7889400.0) < 1.0::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
