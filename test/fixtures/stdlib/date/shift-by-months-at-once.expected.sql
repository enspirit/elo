CASE WHEN DATE '2024-02-29' + INTERVAL 'P1Y2M' = DATE '2025-04-29' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN INTERVAL 'P1Y2M' + DATE '2024-02-29' = DATE '2025-04-29' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN DATE '2024-02-29' - INTERVAL 'P1Y2M' = DATE '2022-12-29' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN DATE '2024-01-30' + (INTERVAL 'P1D' + INTERVAL 'P1M') = DATE '2024-03-01' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN TIMESTAMP '2024-01-30 10:00:00' + (INTERVAL 'PT1H' + INTERVAL 'P1M') = TIMESTAMP '2024-02-29 11:00:00' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
