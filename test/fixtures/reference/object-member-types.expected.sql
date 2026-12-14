












CASE WHEN (jsonb_build_object('a', 1)->>'a')::numeric = 1 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (jsonb_build_object('a', 1)->>'a')::numeric <> 2 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (jsonb_build_object('a', 1.5::double precision)->>'a')::numeric = 1.5::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (jsonb_build_object('a', 1.0::double precision)->>'a')::numeric = 1 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (jsonb_build_object('a', TRUE)->>'a')::boolean = TRUE THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (jsonb_build_object('a', FALSE)->>'a')::boolean <> TRUE THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (jsonb_build_object('a', 'x')->>'a') = 'x' THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (jsonb_build_object('a', DATE '2024-01-15')->>'a')::date = DATE '2024-01-15' THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (jsonb_build_object('a', TIMESTAMP '2024-01-15 10:30:00')->>'a')::timestamp = TIMESTAMP '2024-01-15 10:30:00' THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END


CASE WHEN CAST((jsonb_build_object('a', 1)->>'a')::numeric AS bigint) + 1 = 2 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN CAST((jsonb_build_object('a', 7)->>'a')::numeric AS bigint) - 2 = 5 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN CAST((jsonb_build_object('a', 3)->>'a')::numeric AS bigint) * 3 = 9 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (jsonb_build_object('a', 10)->>'a')::numeric::double precision / 4 = 2.5::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN CAST((jsonb_build_object('a', 1, 'b', 2)->>'a')::numeric AS bigint) + (jsonb_build_object('a', 1, 'b', 2)->>'b')::numeric = 3 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END


CASE WHEN (jsonb_build_object('a', 'x', 'b', 'y')->>'a') || (jsonb_build_object('a', 'x', 'b', 'y')->>'b') = 'xy' THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END


CASE WHEN (jsonb_build_object('a', 10)->>'a')::numeric > 9 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (jsonb_build_object('a', 10)->>'a')::numeric >= 10 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (jsonb_build_object('a', 10)->>'a')::numeric < 11 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (jsonb_build_object('a', 1, 'b', 2)->>'a')::numeric < (jsonb_build_object('a', 1, 'b', 2)->>'b')::numeric THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END

CASE WHEN (jsonb_build_object('a', 'a', 'b', 'b')->>'a') < (jsonb_build_object('a', 'a', 'b', 'b')->>'b') THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END




CASE WHEN UPPER((jsonb_build_object('a', 'x')->>'a')) = 'X' THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN TRIM((jsonb_build_object('a', ' x ')->>'a')) = 'x' THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END


CASE WHEN (SELECT (v_o->>'n')::numeric FROM (SELECT jsonb_build_object('n', 10) AS v_o) AS _let) = 10 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (SELECT CAST((v_o->>'n')::numeric AS bigint) + 5 FROM (SELECT jsonb_build_object('n', 10) AS v_o) AS _let) = 15 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (SELECT elo_int(COALESCE((v_o->>'x'), (0)::text)) FROM (SELECT jsonb_build_object('x', '12') AS v_o) AS _let) = 12 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END






CASE WHEN (SELECT (SELECT v_n FROM (SELECT (v_o->>'n')::numeric AS v_n) AS _let) FROM (SELECT jsonb_build_object('n', 10) AS v_o) AS _let) = 10 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (SELECT (SELECT CAST(v_n AS bigint) + 5 FROM (SELECT (v_o->>'n')::numeric AS v_n) AS _let) FROM (SELECT jsonb_build_object('n', 10) AS v_o) AS _let) = 15 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (SELECT (SELECT (SELECT CAST(v_m AS bigint) * 2 FROM (SELECT v_n AS v_m) AS _let) FROM (SELECT (v_o->>'n')::numeric AS v_n) AS _let) FROM (SELECT jsonb_build_object('n', 10) AS v_o) AS _let) = 20 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (SELECT (SELECT (SELECT v_m > 9 FROM (SELECT v_n AS v_m) AS _let) FROM (SELECT (v_o->>'n')::numeric AS v_n) AS _let) FROM (SELECT jsonb_build_object('n', 10) AS v_o) AS _let) = TRUE THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (SELECT (SELECT v_f FROM (SELECT (v_o->>'f')::numeric AS v_f) AS _let) FROM (SELECT jsonb_build_object('f', 1.5::double precision) AS v_o) AS _let) = 1.5::double precision THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (SELECT (SELECT v_b FROM (SELECT (v_o->>'b')::boolean AS v_b) AS _let) FROM (SELECT jsonb_build_object('b', TRUE) AS v_o) AS _let) = TRUE THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (SELECT (SELECT v_d FROM (SELECT (v_o->>'d')::date AS v_d) AS _let) FROM (SELECT jsonb_build_object('d', DATE '2024-01-15') AS v_o) AS _let) = DATE '2024-01-15' THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END

CASE WHEN (SELECT (SELECT v_s || '-a' FROM (SELECT (v_o->>'s') AS v_s) AS _let) FROM (SELECT jsonb_build_object('s', 'x') AS v_o) AS _let) = 'x-a' THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (SELECT (SELECT (SELECT v_s < v_t FROM (SELECT (v_o->>'t') AS v_t) AS _let) FROM (SELECT (v_o->>'s') AS v_s) AS _let) FROM (SELECT jsonb_build_object('s', 'a', 't', 'b') AS v_o) AS _let) = TRUE THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
