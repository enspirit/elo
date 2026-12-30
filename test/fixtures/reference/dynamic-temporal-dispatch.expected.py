













(lambda _: kAssert(kEq((v_f := lambda v_x: kAdd(v_x, EloDuration.from_iso("P1D")), kApply(v_f, EloDuration.from_iso("P1D")))[-1], EloDuration.from_iso("P2D"))))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: kSub(v_x, EloDuration.from_iso("P1D")), kApply(v_f, EloDuration.from_iso("P2D")))[-1], EloDuration.from_iso("P1D"))))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x, v_y: kAdd(v_x, v_y), kApply(v_f, EloDuration.from_iso("P1D"), EloDuration.from_iso("P1D")))[-1], EloDuration.from_iso("P2D"))))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: kMul(v_x, 2), kApply(v_f, EloDuration.from_iso("P1D")))[-1], EloDuration.from_iso("P2D"))))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: kDiv(v_x, 2), kApply(v_f, EloDuration.from_iso("P2D")))[-1], EloDuration.from_iso("P1D"))))(None)


(lambda _: kAssert(kEq((v_f := lambda v_x: kEq(v_x, EloDuration.from_iso("P1D")), kApply(v_f, EloDuration.from_iso("P1D")))[-1], True)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: kEq(v_x, EloDuration.from_iso("P1D")), kApply(v_f, EloDuration.from_iso("P2D")))[-1], False)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: not kEq(v_x, EloDuration.from_iso("P1D")), kApply(v_f, EloDuration.from_iso("P2D")))[-1], True)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x, v_y: kEq(v_x, v_y), kApply(v_f, EloDuration.from_iso("P1D"), EloDuration.from_iso("P1D")))[-1], True)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x, v_y: kEq(v_x, v_y), kApply(v_f, EloDuration.from_iso("PT24H"), EloDuration.from_iso("P1D")))[-1], True)))(None)


(lambda _: kAssert(kEq((v_f := lambda v_x: kLt(v_x, EloDuration.from_iso("P2D")), kApply(v_f, EloDuration.from_iso("P1D")))[-1], True)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: kGte(v_x, EloDuration.from_iso("P1D")), kApply(v_f, EloDuration.from_iso("P2D")))[-1], True)))(None)


(lambda _: kAssert(kEq((v_f := lambda v_x: kAdd(v_x, EloDuration.from_iso("P1D")), kApply(v_f, _elo_dt(2024, 1, 15, 0, 0, 0)))[-1], _elo_dt(2024, 1, 16, 0, 0, 0))))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: kSub(v_x, EloDuration.from_iso("P1D")), kApply(v_f, _elo_dt(2024, 1, 16, 0, 0, 0)))[-1], _elo_dt(2024, 1, 15, 0, 0, 0))))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: kEq(v_x, _elo_dt(2024, 1, 15, 0, 0, 0)), kApply(v_f, _elo_dt(2024, 1, 15, 0, 0, 0)))[-1], True)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x, v_y: kSub(v_x, v_y), kApply(v_f, _elo_dt(2024, 1, 16, 0, 0, 0), _elo_dt(2024, 1, 15, 0, 0, 0)))[-1], EloDuration.from_iso("P1D"))))(None)


(lambda _: kAssert(kEq((v_f := lambda v_x, v_y: kAdd(v_x, v_y), kApply(v_f, _elo_dt(2026, 3, 1), EloDuration.from_iso("P1M")))[-1], _elo_dt(2026, 4, 1))))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x, v_y: kSub(v_x, v_y), kApply(v_f, _elo_dt(2026, 4, 1), EloDuration.from_iso("P1M")))[-1], _elo_dt(2026, 3, 1))))(None)



(lambda _: kAssert(kEq((v_f := lambda v_x, v_n: kMul(v_x, v_n), kAdd(_elo_dt(2026, 3, 1), kApply(v_f, EloDuration.from_iso("P1M"), 2)))[-1], _elo_dt(2026, 5, 1))))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x, v_n: kMul(v_n, v_x), kAdd(_elo_dt(2026, 3, 1), kApply(v_f, EloDuration.from_iso("P1M"), -1)))[-1], _elo_dt(2026, 2, 1))))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x, v_y: kSub(v_x, v_y), kAdd(_elo_dt(2026, 1, 31), kApply(v_f, EloDuration.from_iso("P1M"), EloDuration.from_iso("P10D"))))[-1], _elo_dt(2026, 2, 18))))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x, v_y: kSub(v_x, v_y), kAdd(_elo_dt(2026, 3, 1), kApply(v_f, EloDuration.from_iso("P2M"), EloDuration.from_iso("P1M"))))[-1], _elo_dt(2026, 4, 1))))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x, v_y: kAdd(v_x, v_y), kAdd(_elo_dt(2026, 3, 1), kApply(v_f, EloDuration.from_iso("P1M"), EloDuration.from_iso("P1D"))))[-1], _elo_dt(2026, 4, 2))))(None)


(lambda _: kAssert((kAdd(EloDuration.from_iso("P1D"), EloDuration.from_iso("P1D")) == EloDuration.from_iso("P2D"))))(None)
(lambda _: kAssert((EloDuration.from_iso("P1D") == EloDuration.from_iso("P1D"))))(None)
(lambda _: kAssert((EloDuration.from_iso("PT24H") == EloDuration.from_iso("P1D"))))(None)
(lambda _: kAssert(kEq(kAdd(_elo_dt(2024, 1, 15, 0, 0, 0), EloDuration.from_iso("P1D")), _elo_dt(2024, 1, 16, 0, 0, 0))))(None)
(lambda _: kAssert(kEq(kAdd(_elo_dt(2026, 3, 1), EloDuration.from_iso("P1M")), _elo_dt(2026, 4, 1))))(None)
(lambda _: kAssert(kEq(kAdd(_elo_dt(2026, 3, 1), kMul(EloDuration.from_iso("P1M"), 2)), _elo_dt(2026, 5, 1))))(None)
(lambda _: kAssert(kEq(kAdd(_elo_dt(2026, 1, 31), kSub(EloDuration.from_iso("P1M"), EloDuration.from_iso("P10D"))), _elo_dt(2026, 2, 18))))(None)



(lambda _: kAssert(kEq((v_f := lambda v_x: kParseDatetime(v_x, "UTC"), kApply(v_f, _elo_dt(2026, 1, 15, 10, 0, 0)))[-1], _elo_dt(2026, 1, 15, 10, 0, 0))))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: kParseDatetime(v_x, "UTC"), kArg(kApply(v_f, kApply(v_f, "2026-01-15T10:00:00+01:00")), 'DateTime').hour)[-1], 9)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: kParseDate(v_x, "UTC"), kApply(v_f, _elo_dt(2026, 1, 15, 23, 30, 0)))[-1], _elo_dt(2026, 1, 15))))(None)


(lambda _: kAssert(kEq((v_f := lambda v_x, v_y: kGt(v_x, v_y), kApply(v_f, _elo_dt(2024, 7, 1, 12, 30, 15, 250000), _elo_dt(2024, 7, 1, 12, 30, 15)))[-1], True)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x, v_y: kEq(v_x, v_y), kApply(v_f, _elo_dt(2024, 7, 1, 12, 30, 15, 250000), kParseDatetime("2024-07-01T12:30:15.250", "UTC")))[-1], True)))(None)
