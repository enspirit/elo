(lambda _: kAssert(kJoin(["a", "b", "c"], ",") == "a,b,c"))(None)
(lambda _: kAssert(kJoin(["hello", "world"], " ") == "hello world"))(None)
(lambda _: kAssert(kJoin(["one"], "-") == "one"))(None)
(lambda _: kAssert(kJoin([], ",") == ""))(None)
