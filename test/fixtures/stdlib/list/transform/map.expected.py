(lambda _: kAssert(kEq(list(map(kFn(lambda v_x: kMul(v_x, 2)), [1, 2, 3])), [2, 4, 6])))(None)
(lambda _: kAssert(kEq(list(map(kFn(lambda v_x: kMul(v_x, 2)), [])), [])))(None)
(lambda _: kAssert(kEq((v_x := 10, list(map(kFn(lambda v_y: kAdd(v_x, v_y)), [1, 2, 3])))[-1], [11, 12, 13])))(None)
