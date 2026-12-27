(lambda _: kAssert((kMember(_, "h") is None)))(None)
(lambda _: kAssert(((v_f := lambda v_x: kMember(v_x, "h"), kApply(v_f, None))[-1] is None)))(None)
(lambda _: kAssert(((v_f := lambda v_x: kMember(v_x, "h"), kApply(v_f, 5))[-1] is None)))(None)
