



(lambda _: kAssert((v_s := "ab", v_r := kCat(v_s, "X"), v_s)[-1] == "ab"))(None)
(lambda _: kAssert((v_s := "ab", kCat(v_s, "X"))[-1] == "abX"))(None)
