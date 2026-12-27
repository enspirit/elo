(lambda _: kAssert(kSubstring("hello", 0, 2) == "he"))(None)
(lambda _: kAssert(kSubstring("hello", 1, 3) == "ell"))(None)
(lambda _: kAssert(kSubstring("hello world", 6, 5) == "world"))(None)
(lambda _: kAssert(kSubstring("hello", 2, 100) == "llo"))(None)
