(lambda _: kAssert(kEq(kSum([1, 2, 3], 0), 6)))(None)
(lambda _: kAssert(kEq(kSum([], 0), 0)))(None)
(lambda _: kAssert(kEq(kSum([1.5, 2.5], 0), 4.0)))(None)
(lambda _: kAssert(kEq(kSum(["a", "b"], ""), "ab")))(None)
(lambda _: kAssert(kEq(kSum([], ""), "")))(None)
(lambda _: kAssert(kEq(kSum([1, 2, 3], 10), 16)))(None)
(lambda _: kAssert(kEq(kSum([EloDuration.from_iso("P1D"), EloDuration.from_iso("P2D")], EloDuration.from_iso("P0D")), EloDuration.from_iso("P3D"))))(None)




(lambda _: kAssert(kEq(kSum([1.5, 2.5], 1.0), 5.0)))(None)
(lambda _: kAssert(kEq(kSum([], 1.0), 1.0)))(None)
(lambda _: kAssert(kEq(kSum([], 10), 10)))(None)
(lambda _: kAssert(kEq(kSum([EloDuration.from_iso("P1D")], EloDuration.from_iso("P1D")), EloDuration.from_iso("P2D"))))(None)
(lambda _: kAssert(kEq(kSum([], EloDuration.from_iso("P1D")), EloDuration.from_iso("P1D"))))(None)
(lambda _: kAssert(kEq(kSum(["a"], "x"), "xa")))(None)
