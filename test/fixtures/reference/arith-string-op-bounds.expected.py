





(lambda _: kAssert(kEq((v_f := lambda v_x: kMul(v_x, 3), kApply(v_f, "ab"))[-1], "ababab")))(None)
(lambda _: kAssert(kStrMul("ab", 3) == "ababab"))(None)
(lambda _: kAssert(kAssertFails(lambda : (v_f := lambda v_x: kMul(v_x, 6000000), kApply(v_f, "ab"))[-1])))(None)
(lambda _: kAssert(kAssertFails(lambda : kStrMul("ab", 6000000))))(None)


(lambda _: kAssert(kEq((v_f := lambda v_x, v_y: kMod(v_x, v_y), kApply(v_f, 7, 3))[-1], 1)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x, v_y: kMod(v_x, v_y), kApply(v_f, -7, 3))[-1], 2)))(None)
(lambda _: kAssert(7 % 3 == 1))(None)
(lambda _: kAssert(kAssertFails(lambda : (v_f := lambda v_x: kMod(v_x, 1), kApply(v_f, "%d"))[-1])))(None)


(lambda _: kAssert(kPow(2, 10) == 1024))(None)
(lambda _: kAssert(kAssertFails(lambda : kPow(2, 20000000))))(None)
