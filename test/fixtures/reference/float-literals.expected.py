









(lambda _: kAssert(7.0 / 2 == 3.5))(None)
(lambda _: kAssert(1.0 / 4 == 0.25))(None)
(lambda _: kAssert(10.0 / 4 == 2.5))(None)
(lambda _: kAssert(3.0 / 2 * 2 == 3))(None)
(lambda _: kAssert(5.0 / 2 == 2.5))(None)
(lambda _: kAssert(1.0 / 3 > 0.33))(None)
(lambda _: kAssert((v_n := 2, 5.0 / v_n)[-1] == 2.5))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: kDiv(9.0, v_x), kApply(v_f, 2))[-1], 4.5)))(None)


(lambda _: kAssert(1.0 == 1))(None)
(lambda _: kAssert(2.0 + 1 == 3))(None)
(lambda _: kAssert(-0.0 == 0))(None)
(lambda _: kAssert(42.0 == 42))(None)


(lambda _: kAssert(kRound(2.0) == 2))(None)
(lambda _: kAssert(abs(-3.0) == 3))(None)
(lambda _: kAssert(kEq((lambda a: min(a) if a else None)([2.0, 1]), 1)))(None)
