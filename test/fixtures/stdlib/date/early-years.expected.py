(lambda _: kAssert(kToString(_elo_dt(900, 1, 2)) == "D0900-01-02"))(None)
(lambda _: kAssert(kToString(_elo_dt(900, 1, 2, 10, 30, 0)) == "D0900-01-02T10:30:00"))(None)
(lambda _: kAssert(_elo_dt(900, 1, 2).year == 900))(None)
