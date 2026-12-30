CASE WHEN elo_to_string(to_jsonb(ARRAY['a', 'b'])) = '[''a'', ''b'']' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
