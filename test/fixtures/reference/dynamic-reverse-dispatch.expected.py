











(lambda _: kAssert(kEq(kArg(kFirst(["abc"]), 'String', 'List')[::-1], "cba")))(None)
(lambda _: kAssert(kEq(kArg(kFirst([[1, 2, 3]]), 'String', 'List')[::-1], [3, 2, 1])))(None)
(lambda _: kAssert(kEq(kArg(kFirst([""]), 'String', 'List')[::-1], "")))(None)
(lambda _: kAssert(kEq(kArg(kFirst([[]]), 'String', 'List')[::-1], [])))(None)


(lambda _: kAssert("abc"[::-1] == "cba"))(None)
(lambda _: kAssert(kEq(list(reversed([1, 2, 3])), [3, 2, 1])))(None)
