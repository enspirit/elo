(lambda _: kAssert(kEq([1, 2, 3], [1, 2, 3])))(None)
(lambda _: kAssert(kEq([1], [1])))(None)
(lambda _: kAssert(kMember({"a": 1, "b": 2}, "a") == 1))(None)
(lambda _: kAssert(kMember({"a": 1}, "a") == 1))(None)
(lambda _: kAssert((v_x := 2, v_y := 3, v_x * v_y)[-1] == 6))(None)
(lambda _: kAssert((v_x := 2, v_x * 2)[-1] == 4))(None)

