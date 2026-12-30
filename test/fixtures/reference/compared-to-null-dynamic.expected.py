(lambda _: kResult(kAssert(kTruthy((v_f := lambda v_x: kEq(v_x, None), kApply(v_f, kIndexOf("abc", "z")))[-1])), "UTC"))(None)
(lambda _: kResult(kAssert(kTruthy((v_f := lambda v_x: not kEq(v_x, "closed"), kApply(v_f, None))[-1])), "UTC"))(None)
(lambda _: kResult(kAssert(kTruthy((v_f := lambda v_x: not (kEq(v_x, "closed")), kApply(v_f, None))[-1])), "UTC"))(None)
(lambda _: kResult(kAssert(kTruthy((v_f := lambda v_x, v_y: kEq(v_x, v_y), kApply(v_f, None, None))[-1])), "UTC"))(None)
