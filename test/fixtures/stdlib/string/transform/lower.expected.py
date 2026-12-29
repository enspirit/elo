(lambda _: kAssert("WORLD".lower() == "world"))(None)
(lambda _: kAssert("MiXeD".lower() == "mixed"))(None)
(lambda _: kAssert((kCat(kCat("HELLO", " "), "WORLD")).lower() == "hello world"))(None)
