




















(lambda _: kAssert(kEq(kPatch([], kArg([2], 'List'), 7), [None, None, 7])))(None)
(lambda _: kAssert(kAssertFails(lambda : kPatch([], kArg([20000000], 'List'), 1))))(None)
(lambda _: kAssert(kAssertFails(lambda : kPatch({"a": []}, kArg(["a", 20000000], 'List'), 1))))(None)



(lambda _: kAssert(kEq((v_f := lambda v_s, v_n: kPad(kArg(v_s, 'String'), kArg(v_n, 'Int'), "-", True), kApply(v_f, "x", 3))[-1], "--x")))(None)
(lambda _: kAssert(kEq((v_f := lambda v_s, v_n: kPad(kArg(v_s, 'String'), kArg(v_n, 'Int'), "-", False), kApply(v_f, "x", 3))[-1], "x--")))(None)
(lambda _: kAssert((v_f := lambda v_s, v_n: kPad(kArg(v_s, 'String'), kArg(v_n, 'Int'), "-", True), kAssertFails(lambda : kApply(v_f, "x", 10000001)))[-1]))(None)
(lambda _: kAssert((v_f := lambda v_s, v_n: kPad(kArg(v_s, 'String'), kArg(v_n, 'Int'), "-", False), kAssertFails(lambda : kApply(v_f, "x", 10000001)))[-1]))(None)




(lambda _: kAssert(kAssertFails(lambda : (v_f := lambda v_x: kMul(v_x, 10000001), kApply(v_f, [1]))[-1])))(None)

(lambda _: kAssert(kAssertFails(lambda : kApply(lambda v_a: kMul(v_a, 10000001), [1]))))(None)



(lambda _: kAssert((v_f := lambda v_xs, v_i: (lambda a, i: a[i] if isinstance(a, list) and isinstance(i, int) and not isinstance(i, bool) and 0 <= i < len(a) else None)(v_xs, v_i), (kApply(v_f, [1, 2], "x") is None))[-1] == True))(None)
(lambda _: kAssert((v_f := lambda v_xs, v_i: (lambda a, i: a[i] if isinstance(a, list) and isinstance(i, int) and not isinstance(i, bool) and 0 <= i < len(a) else None)(v_xs, v_i), (kApply(v_f, "notalist", 0) is None))[-1] == True))(None)
(lambda _: kAssert(kEq((v_f := lambda v_xs, v_i: (lambda a, i: a[i] if isinstance(a, list) and isinstance(i, int) and not isinstance(i, bool) and 0 <= i < len(a) else None)(v_xs, v_i), kApply(v_f, [1, 2], 1))[-1], 2)))(None)
