(lambda _: kAssert(kEq((v_f := lambda v_s, v_n: kMul(v_s, v_n), kApply(v_f, "", 100000000000000000000))[-1], "")))(None)
(lambda _: kAssert(kEq((v_f := lambda v_s, v_n: kMul(v_n, v_s), kApply(v_f, "", 100000000000000000000))[-1], "")))(None)
(lambda _: kAssert(kEq((v_f := lambda v_s, v_n: kMul(v_s, v_n), kApply(v_f, " ".strip(), kInt("99999999999999999999")))[-1], "")))(None)
