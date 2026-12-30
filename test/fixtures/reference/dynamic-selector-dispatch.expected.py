



(lambda _: kAssert(kEq((v_f := lambda v_s: kInt(v_s), kApply(v_f, "42"))[-1], 42)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_s: kInt(v_s), kApply(v_f, "-42"))[-1], -42)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_s: kInt(v_s), kApply(v_f, "08"))[-1], 8)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_s: kInt(v_s), kApply(v_f, "010"))[-1], 10)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_s: kInt(v_s), kApply(v_f, "-08"))[-1], -8)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_s: kInt(v_s), kApply(v_f, 3.7))[-1], 3)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_s: kFloat(v_s), kApply(v_f, "2.5"))[-1], 2.5)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_s: kFloat(v_s), kApply(v_f, "08.5"))[-1], 8.5)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_s: kFloat(v_s), kApply(v_f, 3))[-1], 3.0)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_s: kToString(v_s), kApply(v_f, 42))[-1], "42")))(None)
(lambda _: kAssert(kEq((v_f := lambda v_s: kBool(v_s), kApply(v_f, "true"))[-1], True)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_s: kParseDate(v_s, "UTC"), kApply(v_f, "2025-01-15"))[-1], _elo_dt(2025, 1, 15))))(None)
(lambda _: kAssert(kEq((v_f := lambda v_s: kParseDuration(v_s), kApply(v_f, "P1D"))[-1], EloDuration.from_iso("P1D"))))(None)
(lambda _: kAssertFails(lambda : (v_f := lambda v_s: kInt(v_s), kApply(v_f, "abc"))[-1]))(None)
