CASE WHEN RTRIM('hello  ') = 'hello' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN RTRIM('  hello  ') = '  hello' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN RTRIM('hello') = 'hello' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN RTRIM('   ') = '' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
