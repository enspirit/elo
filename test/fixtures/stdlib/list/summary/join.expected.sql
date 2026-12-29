CASE WHEN array_to_string(ARRAY['a', 'b', 'c'], ',') = 'a,b,c' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN array_to_string(ARRAY['hello', 'world'], ' ') = 'hello world' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN array_to_string(ARRAY['one'], '-') = 'one' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN array_to_string('{}'::text[], ',') = '' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
