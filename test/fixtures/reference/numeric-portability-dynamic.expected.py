




(lambda _: kAssert(kEq((v_f := lambda v_a, v_b: kMod(v_a, v_b), kApply(v_f, -987654321, 2147483647))[-1], 1159829326)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_a, v_b: kMod(v_a, v_b), kApply(v_f, -9007199254740991, 2147483647))[-1], 2143289344)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_a, v_b: kMod(v_a, v_b), kApply(v_f, 9007199254740991, 46341))[-1], 7438)))(None)


(lambda _: kAssert(kEq((v_f := lambda v_a, v_b: kMod(kMul(v_a, v_b), 2147483647), kApply(v_f, 2147483646, 40503))[-1], 2147443144)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_a: kMod(kAdd(46339 * 46340, v_a), 2147483647), kApply(v_f, 2147483646))[-1], 2147349259)))(None)


(lambda _: kAssert(kEq((v_f := lambda v_a, v_b: math.floor(kFinite(kArg(kDiv(v_a, v_b), 'Int', 'Float'))), kApply(v_f, 9007199254740991, 2147483647))[-1], 4194304)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: math.floor(kFinite(kArg(v_x, 'Int', 'Float'))), kApply(v_f, -0.5))[-1], -1)))(None)


(lambda _: kAssert(kEq((v_f := lambda v_x: kPow(v_x, 0.5), kApply(v_f, 2))[-1], 1.4142135623730951)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: kPow(v_x, 0.5), kApply(v_f, 12345.678))[-1], 111.11110655555547)))(None)
