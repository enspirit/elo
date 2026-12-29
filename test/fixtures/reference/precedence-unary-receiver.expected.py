





(lambda _: kAssert(kEq((v_f := lambda v_x: abs(kArg(kNeg(v_x), 'Int', 'Float')), kApply(v_f, 3))[-1], 3)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: abs(kArg(kNeg(v_x), 'Int', 'Float')), kApply(v_f, 2.5))[-1], 2.5)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: math.floor(kFinite(kArg(kNeg(v_x), 'Int', 'Float'))), kApply(v_f, 2.5))[-1], -3)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: math.ceil(kFinite(kArg(kNeg(v_x), 'Int', 'Float'))), kApply(v_f, 2.5))[-1], -2)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: kToString(kNeg(v_x)), kApply(v_f, 3))[-1], "-3")))(None)


(lambda _: kAssert(abs(-3) == 3))(None)
(lambda _: kAssert(math.floor(kFinite(-2.5)) == -3))(None)
