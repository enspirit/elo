






(lambda _: kAssert(kEq((v_f := lambda v_x, v_y: kMul(12, kAdd(v_x, v_y)), kApply(v_f, 1, 2))[-1], 36)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x, v_y: kMul(kAdd(v_x, v_y), 12), kApply(v_f, 1, 2))[-1], 36)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x, v_y: kSub(12, kAdd(v_x, v_y)), kApply(v_f, 1, 2))[-1], 9)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x, v_y: kDiv(12, kAdd(v_x, v_y)), kApply(v_f, 1, 2))[-1], 4)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x, v_y: kMod(12, kAdd(v_x, v_y)), kApply(v_f, 5, 2))[-1], 5)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x, v_y: kPow(kAdd(v_x, v_y), 2), kApply(v_f, 1, 2))[-1], 9)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x, v_y: kNeg(kAdd(v_x, v_y)), kApply(v_f, 40, 15))[-1], -55)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x, v_y: kMul(2, kSub(v_x, v_y)), kApply(v_f, 5, 1))[-1], 8)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x, v_y: kDiv(100, kMul(v_x, v_y)), kApply(v_f, 2, 5))[-1], 10)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x, v_y, v_z: kSub(kMul(v_x, kAdd(v_y, v_z)), 1), kApply(v_f, 2, 3, 4))[-1], 13)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x, v_y: kMul(kAdd(v_x, 1), kAdd(v_y, 1)), kApply(v_f, 2, 3))[-1], 12)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x, v_y: kSub(1, kSub(v_x, v_y)), kApply(v_f, 5, 2))[-1], -2)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x, v_y: kDiv(24, kDiv(v_x, v_y)), kApply(v_f, 6, 2))[-1], 8)))(None)


(lambda _: kAssert(kTimes(12, 1 + 2) == 36))(None)
(lambda _: kAssert(kMinus(12, 1 + 2) == 9))(None)
(lambda _: kAssert(-(40 + 15) == -55))(None)
(lambda _: kAssert(kDiv(24, 6 / 2) == 8))(None)


(lambda _: kAssert(kEq((v_f := lambda v_x, v_y: kGt(kAdd(v_x, v_y), 10), kApply(v_f, 6, 5))[-1], True)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x, v_y: kGt(v_x, v_y) == True, kApply(v_f, 2, 1))[-1], True)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x, v_y: not (kGt(v_x, v_y)), kApply(v_f, 1, 2))[-1], True)))(None)


(lambda _: kAssert(kEq((v_f := lambda v_x: kAdd(v_x, ((10) if (True) else (20))), kApply(v_f, 1))[-1], 11)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: kAdd(v_x, ((10) if (False) else (20))), kApply(v_f, 1))[-1], 21)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: kAdd(((10) if (False) else (20)), v_x), kApply(v_f, 1))[-1], 21)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: kMul(v_x, ((3) if (False) else (4))), kApply(v_f, 2))[-1], 8)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: kNeg(((v_x) if (False) else (kAdd(v_x, 1)))), kApply(v_f, 3))[-1], -4)))(None)





(lambda _: kAssert(kEq((v_a := "ab", list(map(kFn(lambda v_x: (kCat(v_a, "cd")).startswith(kArg(v_x, 'String'))), ["abc"])))[-1], [True])))(None)
(lambda _: kAssert(kEq((v_a := "ab", list(map(kFn(lambda v_x: (kCat(v_a, "cd")).endswith(kArg(v_x, 'String'))), ["bcd"])))[-1], [True])))(None)
(lambda _: kAssert(kEq((v_a := "ab", list(map(kFn(lambda v_x: kContains(kCat(v_a, "cd"), v_x)), ["bc"])))[-1], [True])))(None)
(lambda _: kAssert(kEq((v_a := "ab", list(map(kFn(lambda v_x: kContains(kCat(v_a, "cd"), v_x)), ["z"])))[-1], [False])))(None)
(lambda _: kAssert(kEq((v_a := "ab", list(map(kFn(lambda v_x: kIndexOf(kCat(v_a, "cd"), kArg(v_x, 'String'))), ["c"])))[-1], [2])))(None)
(lambda _: kAssert(kEq((v_a := "ab", list(map(kFn(lambda v_x: kCat(kCat(v_a, "cd"), kArg(v_x, 'String'))), ["e"])))[-1], ["abcde"])))(None)
(lambda _: kAssert(kEq((v_a := "ab", list(map(kFn(lambda v_x: kSubstring(kCat(v_a, "cd"), kArg(v_x, 'Int'), 2)), [1])))[-1], ["bc"])))(None)
(lambda _: kAssert(kEq((v_a := "ab", list(map(kFn(lambda v_x: (kCat(v_a, "cd"))[kArg(v_x, 'Int'):3]), [1])))[-1], ["bc"])))(None)
(lambda _: kAssert(kEq((v_a := "ab", list(map(kFn(lambda v_x: kReplace(kCat(v_a, "cd"), kArg(v_x, 'String'), "Z")), ["c"])))[-1], ["abZd"])))(None)
(lambda _: kAssert(kEq((v_a := "ab", list(map(kFn(lambda v_x: kReplaceAll(kCat(v_a, "cdc"), kArg(v_x, 'String'), "Z")), ["c"])))[-1], ["abZdZ"])))(None)
(lambda _: kAssert(kEq((v_a := "ab", list(map(kFn(lambda v_x: kPad(kCat(v_a, "cd"), 6, kArg(v_x, 'String'), True)), ["0"])))[-1], ["00abcd"])))(None)
(lambda _: kAssert(kEq((v_a := "ab", list(map(kFn(lambda v_x: kSplit(kCat(v_a, ",cd"), kArg(v_x, 'String'))), [","])))[-1], [["ab", "cd"]])))(None)
(lambda _: kAssert(kEq((v_a := [1], list(map(kFn(lambda v_x: kContains(kCat(v_a, [3]), v_x)), [2])))[-1], [False])))(None)
(lambda _: kAssert(kEq((v_a := [1], list(map(kFn(lambda v_x: kContains(kCat(v_a, [3]), v_x)), [3])))[-1], [True])))(None)
