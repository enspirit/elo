
















(lambda _: kAssert(kArg((_p_v_Integer := pInt, v_Integer := lambda v: pUnwrap(_p_v_Integer(v, '')), kApply(v_Integer, "42"))[-1], 'Int') == 42))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x, v_y: kMul(v_x, v_y), kApply(v_f, 2, 3))[-1], 6)))(None)
(lambda _: kAssert(kArg((_p_v_String := pInt, v_String := lambda v: pUnwrap(_p_v_String(v, '')), kApply(v_String, "7"))[-1], 'Int') == 7))(None)
(lambda _: kAssert(kStrMul("ab", 2) == "abab"))(None)
(lambda _: kAssert(kArg((_p_v_Hash := pInt, v_Hash := lambda v: pUnwrap(_p_v_Hash(v, '')), kApply(v_Hash, "1"))[-1], 'Int') == 1))(None)
(lambda _: kAssert(kArg(kMember({"a": 1}, "a"), 'Int') == 1))(None)
