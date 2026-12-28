





(lambda _: kAssert(kEq((v_f := lambda v_x: abs(kNeg(v_x)), kApply(v_f, 3))[-1], 3)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: abs(kNeg(v_x)), kApply(v_f, 2.5))[-1], 2.5)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: math.floor(kNeg(v_x)), kApply(v_f, 2.5))[-1], -3)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: math.ceil(kNeg(v_x)), kApply(v_f, 2.5))[-1], -2)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: kToString(kNeg(v_x)), kApply(v_f, 3))[-1], "-3")))(None)


(lambda _: kAssert(abs(-3) == 3))(None)
(lambda _: kAssert(math.floor(-2.5) == -3))(None)
