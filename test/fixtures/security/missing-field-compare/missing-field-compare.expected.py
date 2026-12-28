





(lambda _: kAssert(kAssertFails(lambda : (v_f := lambda v_x: kGte(kMember(v_x, "score"), 0), kApply(v_f, {}))[-1])))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: kGte(kMember(v_x, "score"), 0), kApply(v_f, {"score": 1}))[-1], True)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: kGte(kMember(v_x, "score"), 0), kApply(v_f, {"score": -1}))[-1], False)))(None)
