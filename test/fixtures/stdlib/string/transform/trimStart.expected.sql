CASE WHEN LTRIM('  hello') = 'hello' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN LTRIM('  hello  ') = 'hello  ' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN LTRIM('hello') = 'hello' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN LTRIM('   ') = '' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
