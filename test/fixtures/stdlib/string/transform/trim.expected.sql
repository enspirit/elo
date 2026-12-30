CASE WHEN TRIM('  hello  ') = 'hello' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN TRIM('no spaces') = 'no spaces' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN TRIM('   ') = '' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN TRIM(elo_cat(' hello ', ' world ')) = 'hello  world' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
