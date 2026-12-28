(lambda _: kAssert((_p_v_T := pSubtype(pInt, [("constraint 'bad\\' failed", "bad\\", lambda v_i: kGt(v_i, 0))]), v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, 5))[-1] == 5))(None)
(lambda _: kAssert((_p_v_T := pSubtype(pInt, [("constraint 'weird'quote' failed", "weird'quote", lambda v_i: kGt(v_i, 0))]), v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, 5))[-1] == 5))(None)
