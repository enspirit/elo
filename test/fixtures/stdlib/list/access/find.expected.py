(lambda _: kAssert(kEq(next(filter(kFn(lambda v_x: kGt(v_x, 1)), [1, 2, 3]), None), 2)))(None)
(lambda _: kAssert(kEq(next(filter(kFn(lambda v_x: kGt(v_x, 5)), [1, 2, 3]), None), None)))(None)
(lambda _: kAssert(kEq(next(filter(kFn(lambda v_x: kGt(v_x, 0)), []), None), None)))(None)
(lambda _: kAssert(kEq(next(filter(kFn(lambda v_x: kGt(len(kArg(v_x, 'String', 'List')), 5)), ["apple", "banana", "cherry"]), None), "banana")))(None)
