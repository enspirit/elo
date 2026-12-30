CASE WHEN DATE '2024-02-29' - -INTERVAL 'P1M' = DATE '2024-03-29' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN DATE '2024-03-31' + -INTERVAL 'P1M' = DATE '2024-02-29' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN DATE '2024-03-15' + -INTERVAL 'P1Y2M3D' = DATE '2023-01-12' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN -INTERVAL 'P1D' = INTERVAL 'P1D' * -1 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN -(-INTERVAL 'PT90M') = INTERVAL 'PT90M' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN -(INTERVAL 'P1D' + INTERVAL 'PT12H') < INTERVAL 'PT0S' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
