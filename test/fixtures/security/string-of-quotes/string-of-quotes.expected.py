






(lambda _: kAssert(kEq((v_f := lambda v_xs: len(kToString(v_xs)), kApply(v_f, [kCat(kCat("it", kChr(39)), "s")]))[-1], 9)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_xs: len(kToString(v_xs)), kApply(v_f, [kCat(kCat("it", kChr(39)), "s"), kCat(kCat("it", kChr(39)), "s"), kCat(kCat("it", kChr(39)), "s"), kCat(kCat("it", kChr(39)), "s")]))[-1], 36)))(None)
