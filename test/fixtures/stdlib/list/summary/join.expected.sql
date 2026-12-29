CASE WHEN elo_join(ARRAY['a', 'b', 'c'], ',') = 'a,b,c' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_join(ARRAY['hello', 'world'], ' ') = 'hello world' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_join(ARRAY['one'], '-') = 'one' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_join('{}'::text[], ',') = '' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
