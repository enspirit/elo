


(lambda _: kAssert(kEq((v_f := lambda v_x: kU32(v_x), kApply(v_f, -1))[-1], 4294967295)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x, v_y: kXor32(v_x, v_y), kApply(v_f, -1, 5))[-1], 4294967290)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x, v_y: kAnd32(v_x, v_y), kApply(v_f, -1, 12345))[-1], 12345)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x, v_y: kOr32(v_x, v_y), kApply(v_f, 61680, 3855))[-1], 65535)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x, v_y: kShl32(v_x, v_y), kApply(v_f, 1, 32))[-1], 1)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x, v_y: kShr32(v_x, v_y), kApply(v_f, -8, 33))[-1], 2147483644)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x, v_y: kMul32(v_x, v_y), kApply(v_f, -2654435761, 123456789))[-1], 2148878203)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x, v_y: kMul32(v_x, v_y), kApply(v_f, 4294967295, 4294967295))[-1], 1)))(None)
(lambda _: kAssertFails(lambda : (v_f := lambda v_x: kU32(v_x), kApply(v_f, 1.5))[-1]))(None)
(lambda _: kAssertFails(lambda : (v_f := lambda v_x: kU32(v_x), kApply(v_f, "1"))[-1]))(None)
(lambda _: kAssertFails(lambda : (v_f := lambda v_x: kU32(v_x), kApply(v_f, True))[-1]))(None)
(lambda _: kAssertFails(lambda : (v_f := lambda v_x, v_y: kMul32(v_x, v_y), kApply(v_f, 2.5, 3))[-1]))(None)
(lambda _: kAssertFails(lambda : (v_f := lambda v_x, v_y: kShl32(v_x, v_y), kApply(v_f, 1, None))[-1]))(None)
