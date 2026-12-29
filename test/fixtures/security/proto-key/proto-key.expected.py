














(lambda _: kAssert(kArg(kMember({"__proto__": 1, "a": 2}, "a"), 'Int') == 2))(None)
(lambda _: kAssert(kArg(kMember({"a": 2, "__proto__": 1}, "a"), 'Int') == 2))(None)
(lambda _: kAssert(({"__proto__": 1} is not None) == True))(None)
(lambda _: kAssert(kArg(kMember(kMember({"x": {"__proto__": 1, "b": 3}}, "x"), "b"), 'Int') == 3))(None)
