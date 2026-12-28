







(lambda _: kAssert(kEq(len(kArg(kFirst([[1, 2], [3]]), 'List')), 2)))(None)
(lambda _: kAssert(kEq(len(kArg(kAt([[1, 2], [3]], 0), 'List')), 2)))(None)
(lambda _: kAssert(kEq(len(kArg(kAt([[1, 2], [3]], 1), 'List')), 1)))(None)
(lambda _: kAssert(kEq(len(kArg(kFirst(["ab", "c"]), 'String', 'List')), 2)))(None)
(lambda _: kAssert(kEq(len(kArg(kAt(["ab", "c"], 1), 'String', 'List')), 1)))(None)
(lambda _: kAssert(kEq(len(kArg(kLast([[1], [2, 3]]), 'List')), 2)))(None)
(lambda _: kAssert(kEq(kSum(kArg(kFirst([[1, 2], [3]]), 'List'), 0), 3)))(None)
(lambda _: kAssert(kEq(kFirst(kArg(kFirst([[7, 8]]), 'List')), 7)))(None)
(lambda _: kAssert(kEq(kArg(kFirst(["ab"]), 'String').upper(), "AB")))(None)


(lambda _: kAssert((kFirst([]) is None)))(None)
(lambda _: kAssert((kAt([], 0) is None)))(None)
(lambda _: kAssert((kAt([1, 2], 9) is None)))(None)
(lambda _: kAssert(kEq(kFirst([5]), 5)))(None)
(lambda _: kAssert(kEq(kAt([5, 6], 1), 6)))(None)
