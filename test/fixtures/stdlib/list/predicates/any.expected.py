(lambda _: kAssert(any(map(lambda v_x: (v_x > 2), [1, 2, 3])) == True))(None)
(lambda _: kAssert(any(map(lambda v_x: (v_x > 5), [1, 2, 3])) == False))(None)
