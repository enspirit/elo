(lambda _: kAssert(kEq((v_f := lambda v_class: kAdd(v_class, 1), kApply(v_f, 1))[-1], 2)))(None)
