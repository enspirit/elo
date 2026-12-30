






(lambda _: kAssert("ab".upper() == "AB"))(None)
(lambda _: kAssert("AB".lower() == "ab"))(None)
(lambda _: kAssert(len("abc") == 3))(None)
(lambda _: kAssert("  a  ".strip() == "a"))(None)
(lambda _: kAssert((kCat("a", "b")).upper() == "AB"))(None)
(lambda _: kAssert(len(kCat("ab", "c")) == 3))(None)
(lambda _: kAssert(kEq(kArg(kFirst(["ab"]), 'String').upper(), "AB")))(None)
