

(lambda _: kAssert(_elo_dt(2024, 7, 1, 12, 30, 15, 250000).minute == 30))(None)
(lambda _: kAssert(kEq(_elo_dt(2024, 7, 1, 12, 30, 15, 250000), kParseDatetime("2024-07-01T12:30:15.250", "UTC"))))(None)
(lambda _: kAssert(_elo_dt(2024, 7, 1, 12, 30, 15, 250000) > _elo_dt(2024, 7, 1, 12, 30, 15)))(None)
(lambda _: kAssert(_elo_dt(2024, 7, 1, 12, 30, 15, 250000) < _elo_dt(2024, 7, 1, 12, 30, 16)))(None)
(lambda _: kAssert(kEq(kSub(_elo_dt(2024, 7, 1, 12, 30, 15, 250000), EloDuration.from_iso("PT15.25S")), _elo_dt(2024, 7, 1, 12, 30, 0))))(None)


(lambda _: kAssert(kEq(_elo_dt(2024, 7, 1, 12, 30, 15, 500000), _elo_dt(2024, 7, 1, 12, 30, 15, 500000))))(None)
(lambda _: kAssert(kEq(_elo_dt(2024, 7, 1, 12, 30, 15, 50000), _elo_dt(2024, 7, 1, 12, 30, 15, 50000))))(None)
(lambda _: kAssert(_elo_dt(2024, 7, 1, 12, 30, 15, 50000) < _elo_dt(2024, 7, 1, 12, 30, 15, 500000)))(None)
(lambda _: kAssert(kEq(_elo_dt(2024, 7, 1, 12, 30, 15), _elo_dt(2024, 7, 1, 12, 30, 15))))(None)


(lambda _: kAssert(kEq(_elo_dt(2024, 7, 1, 12, 30, 15, 123000), kParseDatetime("2024-07-01T12:30:15.123456", "UTC"))))(None)
