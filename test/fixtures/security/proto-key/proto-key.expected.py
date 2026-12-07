














(lambda _: kAssert(kMember({"__proto__": 1, "a": 2}, "a") == 2))(None)
(lambda _: kAssert(kMember({"a": 2, "__proto__": 1}, "a") == 2))(None)
(lambda _: kAssert(({"__proto__": 1} is not None) == True))(None)
(lambda _: kAssert(kMember(kMember({"x": {"__proto__": 1, "b": 3}}, "x"), "b") == 3))(None)
