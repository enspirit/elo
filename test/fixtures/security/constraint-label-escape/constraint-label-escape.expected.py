(lambda _: kAssert(kArg((_p_v_T := pSubtype(pInt, [("constraint 'bad\\' failed", "bad\\", lambda v_i: kGt(v_i, 0))]), v_T := lambda v: pRead(_p_v_T, v), kApply(v_T, 5))[-1], 'Int') == 5))(None)
(lambda _: kAssert(kArg((_p_v_T := pSubtype(pInt, [("constraint 'weird'quote' failed", "weird'quote", lambda v_i: kGt(v_i, 0))]), v_T := lambda v: pRead(_p_v_T, v), kApply(v_T, 5))[-1], 'Int') == 5))(None)
