

(lambda _: kAssert(kEq((v_f := lambda v_x: kSqrt(v_x), kApply(v_f, 2))[-1], 1.4142135623730951)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: kSqrt(v_x), kApply(v_f, 0.25))[-1], 0.5)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: kMul(v_x, 3.141592653589793), kApply(v_f, 2))[-1], 6.283185307179586)))(None)
(lambda _: kAssertFails(lambda : kSqrt(-1)))(None)
(lambda _: kAssertFails(lambda : kSqrt(-0.5)))(None)
(lambda _: kAssertFails(lambda : (v_f := lambda v_x: kSqrt(v_x), kApply(v_f, -4))[-1]))(None)
(lambda _: kAssertFails(lambda : (v_f := lambda v_x: kSqrt(v_x), kApply(v_f, "4"))[-1]))(None)
