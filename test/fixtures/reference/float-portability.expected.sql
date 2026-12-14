








CASE WHEN 0.1::double precision + 0.2::double precision <> 0.3::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN 0.1::double precision + 0.2::double precision = 0.30000000000000004::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN 0.1::double precision * 3 = 0.30000000000000004::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN 1.1::double precision * 1.1::double precision = 1.2100000000000002::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN 0.7::double precision + 0.1::double precision = 0.7999999999999999::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN 2.5::double precision / 0.1::double precision = 25 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END

CASE WHEN elo_mod(0.30000000000000004::double precision, 0.1::double precision) = 2.7755575615628914e-17::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN elo_mod(1000000.1::double precision, 0.7::double precision) = 0.40000000004015823::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN elo_mod(-7.5::double precision, 2) = 0.5::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN elo_mod(7.5::double precision, -2) = -0.5::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN elo_mod(10.0::double precision, 3) = 1.0::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN elo_mod(-1e-20::double precision, 1) = 1.0::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN elo_mod(-1e-20::double precision, -1) = -1e-20::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN elo_mod(7, 2.5::double precision) = 2.0::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN elo_mod(-7, 2.5::double precision) = 0.5::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN elo_mod(7, -2.5::double precision) = -0.5::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN ((-7 % 3) + 3) % 3 = 2 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
