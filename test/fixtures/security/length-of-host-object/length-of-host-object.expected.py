




(lambda _: kAssert(kAssertFails(lambda : (v_f := lambda v_x: len(kArg(v_x, 'String', 'List')), kApply(v_f, kToday("UTC")))[-1])))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: len(kArg(v_x, 'String', 'List')), kApply(v_f, [1, 2, 3]))[-1], 3)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: len(kArg(v_x, 'String', 'List')), kApply(v_f, "abc"))[-1], 3)))(None)
