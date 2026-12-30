(lambda _: kAssert(kEq((v_f := lambda v_x: kToString(v_x), kApply(v_f, 10 / 2))[-1], "5")))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: kToString([v_x]), kApply(v_f, 1.0))[-1], "[1]")))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: kToString({"a": v_x}), kApply(v_f, 2.5 * 2))[-1], "{a: 5}")))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: kJoin([v_x, 1.5], ","), kApply(v_f, 2.0))[-1], "2,1.5")))(None)
