(lambda _: kAssert(kToString(EloDuration.from_iso("P14M")) == "P14M"))(None)
(lambda _: kAssert(kToString([kMul(EloDuration.from_iso("P1D"), 1.5), None]) == "[P1DT12H, null]"))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: kToString(v_x), kApply(v_f, EloDuration.from_iso("PT90M")))[-1], "PT1H30M")))(None)
