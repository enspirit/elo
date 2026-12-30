







(lambda _: kAssert(7 / 2 == 3.5))(None)
(lambda _: kAssert(1 / 4 == 0.25))(None)
(lambda _: kAssert(10 / 4 == 2.5))(None)
(lambda _: kAssert(1 / 3 > 0.33))(None)
(lambda _: kAssert(kTimes(3 / 2, 2) == 3))(None)
(lambda _: kAssert(100 / 8 == 12.5))(None)
(lambda _: kAssert(-7 / 2 == -3.5))(None)
(lambda _: kAssert(0 / 5 == 0))(None)


(lambda _: kAssert(7.0 / 2 == 3.5))(None)
(lambda _: kAssert(7 / 2.0 == 3.5))(None)
(lambda _: kAssert(7.5 / 2.5 == 3))(None)


(lambda _: kAssert((v_n := 2, kDiv(7, v_n))[-1] == 3.5))(None)
(lambda _: kAssert((v_a := 10, v_b := 4, kDiv(v_a, v_b))[-1] == 2.5))(None)


(lambda _: kAssert((1 + 1) / 4 == 0.5))(None)
(lambda _: kAssert(kDiv(24, 6 / 2) == 8))(None)
(lambda _: kAssert(kRound(7 / 2) == 4))(None)
