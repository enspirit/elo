(lambda _: kAssert(kEq(sorted(["banana", "apple", "cherry"], key=kFn(lambda v_x: len(v_x))), ["apple", "banana", "cherry"])))(None)
(lambda _: kAssert(kEq(sorted([3, 1, 2], key=kFn(lambda v_x: v_x)), [1, 2, 3])))(None)
(lambda _: kAssert(kEq(sorted([], key=kFn(lambda v_x: v_x)), [])))(None)
