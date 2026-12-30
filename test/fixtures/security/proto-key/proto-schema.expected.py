

















(lambda _: kAssert(kEq(kArg((_p_v_T := pSchema([("__proto__", pInt, False)], "closed", None), v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, {"__proto__": 1}))[-1], 'Tuple'), {"__proto__": 1})))(None)
(lambda _: kAssert(kEq(kArg((_p_v_T := pSchema([("__proto__", pInt, False), ("b", pInt, False)], "closed", None), v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, {"__proto__": 1, "b": 2}))[-1], 'Tuple'), {"__proto__": 1, "b": 2})))(None)
(lambda _: kAssert(kEq(kArg((_p_v_T := pSchema([("__proto__", pSchema([("a", pInt, False)], "closed", None), False)], "closed", None), v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, {"__proto__": {"a": 1}}))[-1], 'Tuple'), {"__proto__": {"a": 1}})))(None)
(lambda _: kAssert(kEq(kArg((_p_v_T := pSchema([("a", pInt, False)], "closed", None), v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, {"a": 1}))[-1], 'Tuple'), {"a": 1})))(None)
