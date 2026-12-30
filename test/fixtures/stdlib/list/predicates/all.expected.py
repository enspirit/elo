(lambda _: kAssert(all(map(kFn(lambda v_x: kGt(v_x, 0)), [1, 2, 3])) == True))(None)
(lambda _: kAssert(all(map(kFn(lambda v_x: kGt(v_x, 2)), [1, 2, 3])) == False))(None)
