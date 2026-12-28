(lambda _: kAssert(kEq(kMin([3, 1, 4, 1, 5]), 1)))(None)
(lambda _: kAssert(kEq(kMin([42]), 42)))(None)
(lambda _: kAssert(kEq(kMin([-3, -1, -4]), -4)))(None)
(lambda _: kAssert((kMin([]) is None)))(None)


(lambda _: kAssert(kTypeOf(kMin([_elo_start_of_day(_dt.datetime.now()), kSub(_elo_start_of_day(_dt.datetime.now()), EloDuration.from_iso("P1D"))])) == "DateTime"))(None)
(lambda _: kAssert(kEq(kMin([_elo_start_of_day(_dt.datetime.now()), kSub(_elo_start_of_day(_dt.datetime.now()), EloDuration.from_iso("P1D"))]), kSub(_elo_start_of_day(_dt.datetime.now()), EloDuration.from_iso("P1D")))))(None)



(lambda _: kAssert(min(3, 7) == 3))(None)
(lambda _: kAssert(min(7, 3) == 3))(None)
(lambda _: kAssert(min(-5, 2) == -5))(None)
(lambda _: kAssert(min(4, 4) == 4))(None)
(lambda _: kAssert(min(2.5, 1.5) == 1.5))(None)
(lambda _: kAssert(min(1, 2.5) == 1))(None)



(lambda _: kAssert(kMin2("a", "b") == "a"))(None)
(lambda _: kAssert(kMin2("b", "a") == "a"))(None)
