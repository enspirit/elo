(lambda _: kAssert(kEq(functools.reduce(kFn(lambda v_acc, v_x: kAdd(v_acc, v_x)), [1, 2, 3], 0), 6)))(None)
(lambda _: kAssert(kEq(functools.reduce(kFn(lambda v_acc, v_x: kAdd(v_acc, v_x)), ["a", "b", "c"], ""), "abc")))(None)
