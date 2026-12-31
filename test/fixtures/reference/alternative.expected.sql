CASE WHEN COALESCE(42, 0) = 42 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN COALESCE('hello', 'default') = 'hello' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN COALESCE((NULLIF(elo_position('hello', 'l'), 0) - 1), -1) = 2 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN COALESCE((NULLIF(elo_position('hello', 'x'), 0) - 1), -1) = -1 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN COALESCE((NULLIF(elo_position('hello', 'x'), 0) - 1), (NULLIF(elo_position('hello', 'z'), 0) - 1), -1) = -1 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN COALESCE((NULLIF(elo_position('hello', 'x'), 0) - 1), (NULLIF(elo_position('hello', 'l'), 0) - 1), -1) = 2 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT COALESCE(v_x, 0) FROM (SELECT 42 AS v_x OFFSET 0) AS _let) = 42 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT elo_int(COALESCE((to_jsonb(v_tuple)->>'x'), (0)::text)) FROM (SELECT jsonb_build_object('x', '12') AS v_tuple OFFSET 0) AS _let) = 12 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
