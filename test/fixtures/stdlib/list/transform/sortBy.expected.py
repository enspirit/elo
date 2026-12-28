(lambda _: kAssert(kEq(kSortBy(["banana", "apple", "cherry"], kFn(lambda v_x: len(kArg(v_x, 'String', 'List')))), ["apple", "banana", "cherry"])))(None)
(lambda _: kAssert(kEq(kSortBy([3, 1, 2], kFn(lambda v_x: v_x)), [1, 2, 3])))(None)
(lambda _: kAssert(kEq(kSortBy([], kFn(lambda v_x: v_x)), [])))(None)
