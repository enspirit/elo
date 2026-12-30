(lambda _: kAssert("hello".upper() == "HELLO"))(None)
(lambda _: kAssert("MiXeD".upper() == "MIXED"))(None)
(lambda _: kAssert((kCat(kCat("hello", " "), "world")).upper() == "HELLO WORLD"))(None)
