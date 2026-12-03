(lambda _: kAssert(kTypeOf([]) == "List"))(None)
(lambda _: kAssert(kTypeOf([1, 2, 3]) == "List"))(None)
(lambda _: kAssert(kTypeOf(["a", "b"]) == "List"))(None)
(lambda _: kAssert((v_items := [1, 2, 3], kTypeOf(v_items))[-1] == "List"))(None)
