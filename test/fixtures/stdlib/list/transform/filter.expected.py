(lambda _: kAssert(kEq(list(filter(kFn(lambda v_x: kGt(v_x, 2)), [1, 2, 3, 4])), [3, 4])))(None)
(lambda _: kAssert(kEq(list(filter(kFn(lambda v_x: kGt(v_x, 0)), [])), [])))(None)
