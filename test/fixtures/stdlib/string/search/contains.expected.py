(lambda _: kAssert(kContains("hello world", "lo wo")))(None)
(lambda _: kAssert(kContains("hello world", "hello")))(None)
(lambda _: kAssert(not (kContains("hello world", "xyz"))))(None)
