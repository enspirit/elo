(lambda _: kAssert(kEq(kFlat([[1, 2], [3, 4]]), [1, 2, 3, 4])))(None)
(lambda _: kAssert(kEq(kFlat([[1], [2], [3]]), [1, 2, 3])))(None)
(lambda _: kAssert(kEq(kFlat([[], [1, 2]]), [1, 2])))(None)
(lambda _: kAssert(kEq(kFlat([]), [])))(None)





(lambda _: kAssert(kEq(kFlat([[1], [2, 3]]), [1, 2, 3])))(None)
(lambda _: kAssert(kEq(kFlat([[1, 2, 3], [4]]), [1, 2, 3, 4])))(None)
(lambda _: kAssert(kEq(kFlat([[1, 2], []]), [1, 2])))(None)
(lambda _: kAssert(kEq(kFlat([[], []]), [])))(None)
(lambda _: kAssert(kEq(kFlat([[1, 2]]), [1, 2])))(None)


(lambda _: kAssert(kEq(kFlat([["a"], ["b", "c"]]), ["a", "b", "c"])))(None)
(lambda _: kAssert(kEq(kFlat([1, 2]), [1, 2])))(None)
(lambda _: kAssert(kEq(kFlat((v_x := [[1], [2]], v_x)[-1]), [1, 2])))(None)
