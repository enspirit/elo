



(lambda _: kAssert(kEq((v_f := lambda v_x: kAdd(v_x, 1), v_g := v_f, kApply(v_g, 1))[-1], 2)))(None)
(lambda _: kAssert(kEq((v_o := {"f": lambda v_x: kAdd(v_x, 1)}, kApply(kMember(v_o, "f"), 1))[-1], 2)))(None)
(lambda _: kAssert(kEq((v_o := {"f": lambda v_x: kAdd(v_x, 1)}, v_g := kMember(v_o, "f"), kApply(v_g, 1))[-1], 2)))(None)
(lambda _: kAssert(kEq((v_o := {"m": {"f": lambda v_x: kAdd(v_x, 1)}}, kApply(kMember(kMember(v_o, "m"), "f"), 1))[-1], 2)))(None)
(lambda _: kAssert(kEq((v_mk := lambda v_a: lambda v_b: kAdd(v_a, v_b), kApply(kApply(v_mk, 1), 2))[-1], 3)))(None)
(lambda _: kAssert(kEq((v_mk := lambda v_a: {"add": lambda v_b: kAdd(v_a, v_b)}, kApply(kMember(kApply(v_mk, 1), "add"), 2))[-1], 3)))(None)
(lambda _: kAssert(kEq((v_o := {"f": lambda v_x: kAdd(v_x, 1)}, list(map(kRun(kMember(v_o, "f")), [1, 2])))[-1], [2, 3])))(None)
(lambda _: kAssert(kEq((v_f := ((lambda v_x: kAdd(v_x, 1)) if (1 < 2) else (lambda v_x: kAdd(v_x, 2))), kApply(v_f, 1))[-1], 2)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_g: 1, kApply(v_f, v_f))[-1], 1)))(None)
