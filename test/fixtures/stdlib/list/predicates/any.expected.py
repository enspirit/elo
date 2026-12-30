(lambda _: kAssert(any(map(kFn(lambda v_x: kGt(v_x, 2)), [1, 2, 3])) == True))(None)
(lambda _: kAssert(any(map(kFn(lambda v_x: kGt(v_x, 5)), [1, 2, 3])) == False))(None)
