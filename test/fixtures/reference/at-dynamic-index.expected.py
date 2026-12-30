

















(lambda _: kAssert(kEq((v_i := 1, kAt([10, 20, 30], v_i))[-1], 20)))(None)
(lambda _: kAssert(kEq((v_i := 2, kAt(["a", "b", "c"], v_i))[-1], "c")))(None)
(lambda _: kAssert(kEq((v_i := 1, kAt([10, 20, 30], kPlus(v_i, 1)))[-1], 30)))(None)
(lambda _: kAssert((v_i := 99, (kAt([10, 20, 30], v_i) is None))[-1] == True))(None)



(lambda _: kAssert(kEq((v_f := lambda v_xs, v_i: (lambda a, i: a[i] if isinstance(a, list) and isinstance(i, int) and not isinstance(i, bool) and 0 <= i < len(a) else None)(v_xs, v_i), kApply(v_f, [10, 20, 30], 2))[-1], 30)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_xs, v_i: (lambda a, i: a[i] if isinstance(a, list) and isinstance(i, int) and not isinstance(i, bool) and 0 <= i < len(a) else None)(v_xs, v_i), kApply(v_f, ["a", "b"], 0))[-1], "a")))(None)
(lambda _: kAssert(kEq((v_f := lambda v_xs, v_i: ((lambda a, i: a[i] if isinstance(a, list) and isinstance(i, int) and not isinstance(i, bool) and 0 <= i < len(a) else None)(v_xs, v_i) is None), kApply(v_f, [10, 20], 99))[-1], True)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_i: (lambda a, i: a[i] if isinstance(a, list) and isinstance(i, int) and not isinstance(i, bool) and 0 <= i < len(a) else None)([10, 20, 30], v_i), kApply(v_f, 1))[-1], 20)))(None)


(lambda _: kAssert(kEq((v_f := lambda v_xs, v_i: ((lambda a, i: a[i] if isinstance(a, list) and isinstance(i, int) and not isinstance(i, bool) and 0 <= i < len(a) else None)(v_xs, v_i) is None), kApply(v_f, [10, 20], -1))[-1], True)))(None)
(lambda _: kAssert((v_i := -1, (kAt([10, 20], v_i) is None))[-1] == True))(None)
