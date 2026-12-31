(lambda _: kAssert(kEq((v_f := lambda v_d: kAdd(_elo_dt(2024, 1, 15), v_d), kApply(v_f, EloDuration.from_iso("P1W2D")))[-1], _elo_dt(2024, 1, 24))))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: kParseDuration(v_x), kApply(v_f, "P1W2D"))[-1], EloDuration.from_iso("P1W2D"))))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: kParseDate(v_x, "UTC"), kApply(v_f, "1582-10-10"))[-1], _elo_dt(1582, 10, 10))))(None)
