CASE WHEN INTERVAL 'P1W2D' = INTERVAL 'P9D' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN INTERVAL 'P1WT1H' = INTERVAL 'P7DT1H' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN INTERVAL 'P1M1W' = elo_duration('P1M1W') THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN DATE '2024-01-15' + INTERVAL 'P1W2D' = DATE '2024-01-24' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_date('1582-10-10', 'UTC') = DATE '1582-10-10' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
