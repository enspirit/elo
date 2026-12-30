(lambda _: kAssert(kEq(kAvg([1, 2, 3]), 2.0)))(None)
(lambda _: kAssert(kEq(kAvg([4, 8]), 6.0)))(None)
(lambda _: kAssert(kEq(kAvg([1.5, 2.5]), 2.0)))(None)
(lambda _: kAssert((kAvg([]) is None)))(None)
