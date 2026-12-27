













(lambda _: kAssert(kEq((v_f := lambda v_x: kToString(v_x), kApply(v_f, "hello"))[-1], "hello")))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: kToString(v_x), kApply(v_f, ""))[-1], "")))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: kToString(v_x), kApply(v_f, "it's"))[-1], "it's")))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: kToString(v_x), kApply(v_f, "[1, 2]"))[-1], "[1, 2]")))(None)


(lambda _: kAssert(kEq((v_f := lambda v_x: kToString(v_x), kApply(v_f, 123))[-1], "123")))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: kToString(v_x), kApply(v_f, True))[-1], "true")))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: kToString(v_x), kApply(v_f, False))[-1], "false")))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: kToString(v_x), kApply(v_f, None))[-1], "null")))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: kToString(v_x), kApply(v_f, [1, 2, 3]))[-1], "[1, 2, 3]")))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: kToString(v_x), kApply(v_f, ["a", "b"]))[-1], "['a', 'b']")))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: kToString(v_x), kApply(v_f, {"name": "Alice"}))[-1], "{name: 'Alice'}")))(None)



(lambda _: kAssert(kToString(["a", "b"]) == "['a', 'b']"))(None)
(lambda _: kAssert(kToString({"name": "Alice"}) == "{name: 'Alice'}"))(None)
