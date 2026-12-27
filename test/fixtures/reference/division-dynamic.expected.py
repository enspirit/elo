






(lambda _: kAssert(kEq((v_f := lambda v_a, v_b: kDiv(v_a, v_b), kApply(v_f, 7, 2))[-1], 3.5)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_a, v_b: kDiv(v_a, v_b), kApply(v_f, 1, 4))[-1], 0.25)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_a, v_b: kDiv(v_a, v_b), kApply(v_f, 7.5, 2.5))[-1], 3)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_a, v_b: kDiv(v_a, v_b), kApply(v_f, 10, 4))[-1], 2.5)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_a, v_b: kDiv(v_a, v_b), kApply(v_f, -7, 2))[-1], -3.5)))(None)


(lambda _: kAssert(7 / 2 == 3.5))(None)
(lambda _: kAssert(1 / 4 == 0.25))(None)
(lambda _: kAssert(7.5 / 2.5 == 3))(None)
