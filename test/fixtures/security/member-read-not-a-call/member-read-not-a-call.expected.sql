





CASE WHEN (to_jsonb(((jsonb_build_object('a', ARRAY['select 1 as x']))::jsonb #> (ARRAY['a'])::text[])[1]) ->> 'ts_stat') IS NULL THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (to_jsonb(((jsonb_build_object('a', ARRAY['select 1 as x']))::jsonb #> (ARRAY['a'])::text[])[1]) ->> 'lo_create') IS NULL THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
