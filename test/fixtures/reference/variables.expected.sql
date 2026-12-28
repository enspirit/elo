CASE WHEN (to_jsonb($1) ->> 'x') + (to_jsonb($1) ->> 'y') = 15 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (to_jsonb($1) ->> 'price') + (to_jsonb($1) ->> 'tax') = 110 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (to_jsonb($1) ->> 'user_age') + (to_jsonb($1) ->> 'account_balance') = 2525 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
CASE WHEN (to_jsonb($1) ->> 'var1') + (to_jsonb($1) ->> 'var2') = 30 THEN TRUE ELSE (SELECT pg_terminate_backend(pg_backend_pid())) END
