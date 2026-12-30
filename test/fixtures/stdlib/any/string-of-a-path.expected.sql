CASE WHEN elo_to_string(ARRAY['a', 'b']) = '[''a'', ''b'']' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
