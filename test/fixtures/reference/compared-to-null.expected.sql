CASE WHEN NULL IS NULL THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN 1 IS NOT NULL THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (1 IS NULL) IS NOT TRUE THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (NULLIF(elo_position('abc', 'z'), 0) - 1) IS NULL THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (NULLIF(elo_position('abc', 'z'), 0) - 1) IS NULL THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (NULLIF(elo_position('abc', 'a'), 0) - 1) IS NOT NULL THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN CASE WHEN (NULLIF(elo_position('abc', 'z'), 0) - 1) IS NULL THEN 'none' ELSE 'some' END = 'none' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT (to_jsonb(v_x)->>'a') IS NULL FROM (SELECT jsonb_build_object('a', NULL) AS v_x OFFSET 0) AS _let) THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT (to_jsonb(v_x)->>'a') IS NOT NULL FROM (SELECT jsonb_build_object('a', 'open') AS v_x OFFSET 0) AS _let) THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT (to_jsonb(v_x)->>'a') IS DISTINCT FROM 'closed' FROM (SELECT jsonb_build_object('a', NULL) AS v_x OFFSET 0) AS _let) THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT (to_jsonb(v_x)->>'a') = 'closed' IS NOT TRUE FROM (SELECT jsonb_build_object('a', NULL) AS v_x OFFSET 0) AS _let) THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT (to_jsonb(v_x)->>'a') IS NOT DISTINCT FROM (to_jsonb(v_x)->>'b') FROM (SELECT jsonb_build_object('a', NULL, 'b', NULL) AS v_x OFFSET 0) AS _let) THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT (to_jsonb(v_x)->>'a') IS DISTINCT FROM (to_jsonb(v_x)->>'b') FROM (SELECT jsonb_build_object('a', NULL, 'b', 'b') AS v_x OFFSET 0) AS _let) THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT ((to_jsonb(v_x)->>'a') IS NOT DISTINCT FROM (to_jsonb(v_x)->>'b')) IS NOT TRUE FROM (SELECT jsonb_build_object('a', NULL, 'b', 'b') AS v_x OFFSET 0) AS _let) THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN (SELECT (to_jsonb(v_x)->>'a') IS NOT DISTINCT FROM (to_jsonb(v_x)->>'b') FROM (SELECT jsonb_build_object('a', 'b', 'b', 'b') AS v_x OFFSET 0) AS _let) THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
