(lambda _: kAssert(kEq((v_f := lambda v_a, v_b, v_c: kMod(v_a, kMul(v_b, v_c)), kApply(v_f, 7, 2, 3))[-1], 1)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_a, v_b: ((kTruthy(v_a) or kTruthy(v_b)) is None), kApply(v_f, True, False))[-1], False)))(None)
(lambda _: kResult(kAssert(kTruthy((v_f := lambda v_a: kEq(not kTruthy(v_a), True) == False, kApply(v_f, True))[-1])), "UTC"))(None)
