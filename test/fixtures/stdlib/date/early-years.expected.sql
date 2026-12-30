CASE WHEN elo_to_string(DATE '0900-01-02') = 'D0900-01-02' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN elo_to_string(TIMESTAMP '0900-01-02 10:30:00') = 'D0900-01-02T10:30:00' THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
CASE WHEN EXTRACT(YEAR FROM DATE '0900-01-02') = 900 THEN TRUE ELSE elo_assertion_failed('Assertion failed') END
