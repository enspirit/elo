



(lambda _: kAssert((v_s := "ab", v_r := v_s + "X", v_s)[-1] == "ab"))(None)
(lambda _: kAssert((v_s := "ab", v_s + "X")[-1] == "abX"))(None)
