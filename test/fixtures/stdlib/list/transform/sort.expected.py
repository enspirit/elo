(lambda _: kAssert(kEq(kSort([3, 1, 4, 1, 5]), [1, 1, 3, 4, 5])))(None)
(lambda _: kAssert(kEq(kSort(["banana", "apple", "cherry"]), ["apple", "banana", "cherry"])))(None)
(lambda _: kAssert(kEq(kSort([]), [])))(None)
(lambda _: kAssert(kEq(kSort([1]), [1])))(None)
