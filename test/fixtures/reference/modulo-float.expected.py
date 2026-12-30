













(lambda _: kAssert(kMod(-1e-20, -1) == -1e-20))(None)
(lambda _: kAssert(kMod(1e-20, -1) == -1.0))(None)
(lambda _: kAssert(-1e-20 % 1 == 1.0))(None)
(lambda _: kAssert(-1e-17 % 3 == 3.0))(None)
(lambda _: kAssert(-0.1 % 3 == 2.9))(None)
(lambda _: kAssert(kMod(5.5, -2) == -0.5))(None)
(lambda _: kAssert(7.5 % 2 == 1.5))(None)


(lambda _: kAssert(kEq((v_f := lambda v_a, v_b: kMod(v_a, v_b), kApply(v_f, -1e-20, -1))[-1], -1e-20)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_a, v_b: kMod(v_a, v_b), kApply(v_f, 1e-20, -1))[-1], -1.0)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_a, v_b: kMod(v_a, v_b), kApply(v_f, -1e-20, 1))[-1], 1.0)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_a, v_b: kMod(v_a, v_b), kApply(v_f, -1e-17, 3))[-1], 3.0)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_a, v_b: kMod(v_a, v_b), kApply(v_f, -7, 3))[-1], 2)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_a, v_b: kMod(v_a, v_b), kApply(v_f, 7, -3))[-1], -2)))(None)
