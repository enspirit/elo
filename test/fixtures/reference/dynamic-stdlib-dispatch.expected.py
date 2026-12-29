
















(lambda _: kAssert(kEq((v_f := lambda v_s: kArg(v_s, 'String').strip(), kApply(v_f, "  a  "))[-1], "a")))(None)
(lambda _: kAssert(kEq((v_f := lambda v_s: kArg(v_s, 'String').lstrip(), kApply(v_f, "  a"))[-1], "a")))(None)
(lambda _: kAssert(kEq((v_f := lambda v_s: kArg(v_s, 'String').rstrip(), kApply(v_f, "a  "))[-1], "a")))(None)
(lambda _: kAssert(kEq((v_f := lambda v_s: (len(kArg(v_s, 'String', 'List')) == 0), kApply(v_f, ""))[-1], True)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_s: (len(kArg(v_s, 'String').strip()) == 0), kApply(v_f, "  "))[-1], True)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_s: kArg(v_s, 'String') + "b", kApply(v_f, "a"))[-1], "ab")))(None)
(lambda _: kAssert(kEq((v_f := lambda v_s: kArg(v_s, 'String').startswith("ab"), kApply(v_f, "abc"))[-1], True)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_s: kArg(v_s, 'String').endswith("bc"), kApply(v_f, "abc"))[-1], True)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_s: kIndexOf(kArg(v_s, 'String'), "b"), kApply(v_f, "abc"))[-1], 1)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_s: kSplit(kArg(v_s, 'String'), ","), kApply(v_f, "a,b"))[-1], ["a", "b"])))(None)
(lambda _: kAssert(kEq((v_f := lambda v_s: kSubstring(kArg(v_s, 'String'), 1, 2), kApply(v_f, "abcd"))[-1], "bc")))(None)
(lambda _: kAssert(kEq((v_f := lambda v_s: kArg(v_s, 'String')[1:3], kApply(v_f, "abcd"))[-1], "bc")))(None)
(lambda _: kAssert(kEq((v_f := lambda v_s: kArg(v_s, 'String').replace("a", "z", 1), kApply(v_f, "aba"))[-1], "zba")))(None)
(lambda _: kAssert(kEq((v_f := lambda v_s: kReplaceAll(kArg(v_s, 'String'), "a", "z"), kApply(v_f, "aba"))[-1], "zbz")))(None)
(lambda _: kAssert(kEq((v_f := lambda v_s: kPad(kArg(v_s, 'String'), 3, "0", True), kApply(v_f, "7"))[-1], "007")))(None)
(lambda _: kAssert(kEq((v_f := lambda v_s: kPad(kArg(v_s, 'String'), 3, "0", False), kApply(v_f, "7"))[-1], "700")))(None)
(lambda _: kAssert(kEq((v_f := lambda v_s: kMember((lambda s: (lambda _m: {"n": _m.group(1)} if _m else {"n": None})(re.search("id=(.*)$", s) if isinstance(s, str) else None))(v_s), "n"), kApply(v_f, "id=42"))[-1], "42")))(None)


(lambda _: kAssert(kEq((v_f := lambda v_xs: list(map(kFn(lambda v_x: kMul(v_x, 2)), kArg(v_xs, 'List'))), kApply(v_f, [1, 2]))[-1], [2, 4])))(None)
(lambda _: kAssert(kEq((v_f := lambda v_xs: list(filter(kFn(lambda v_x: kGt(v_x, 1)), kArg(v_xs, 'List'))), kApply(v_f, [1, 2]))[-1], [2])))(None)
(lambda _: kAssert(kEq((v_f := lambda v_xs: all(map(kFn(lambda v_x: kGt(v_x, 0)), kArg(v_xs, 'List'))), kApply(v_f, [1, 2]))[-1], True)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_xs: any(map(kFn(lambda v_x: kGt(v_x, 1)), kArg(v_xs, 'List'))), kApply(v_f, [1, 2]))[-1], True)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_xs: next(filter(kFn(lambda v_x: kGt(v_x, 1)), kArg(v_xs, 'List')), None), kApply(v_f, [1, 2]))[-1], 2)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_xs: kSortBy(kArg(v_xs, 'List'), kFn(lambda v_x: kNeg(v_x))), kApply(v_f, [1, 2]))[-1], [2, 1])))(None)
(lambda _: kAssert(kEq((v_f := lambda v_xs: functools.reduce(kFn(lambda v_a, v_x: kAdd(v_a, v_x)), kArg(v_xs, 'List'), 0), kApply(v_f, [1, 2]))[-1], 3)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_xs: kJoin(kArg(v_xs, 'List'), "-"), kApply(v_f, ["a", "b"]))[-1], "a-b")))(None)


(lambda _: kAssert(kEq((v_f := lambda v_b: not v_b, kApply(v_f, False))[-1], True)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_n: kPos(v_n), kApply(v_f, 3))[-1], 3)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: kRoundTo(kArg(v_x, 'Int', 'Float'), 1), kApply(v_f, 1.25))[-1], 1.3)))(None)


(lambda _: kAssert("  a  ".strip() == "a"))(None)
(lambda _: kAssert((len("  ".strip()) == 0) == True))(None)
(lambda _: kAssert("a" + "b" == "ab"))(None)
(lambda _: kAssert(kEq(kIndexOf("abc", "b"), 1)))(None)
(lambda _: kAssert(kSubstring("abcd", 1, 2) == "bc"))(None)
(lambda _: kAssert(kReplaceAll("aba", "a", "z") == "zbz"))(None)
(lambda _: kAssert(kPad("7", 3, "0", True) == "007"))(None)
(lambda _: kAssert(kEq(kMember((lambda s: (lambda _m: {"n": _m.group(1)} if _m else {"n": None})(re.search("id=(.*)$", s) if isinstance(s, str) else None))("id=42"), "n"), "42")))(None)
(lambda _: kAssert(kEq(list(map(kFn(lambda v_x: kMul(v_x, 2)), [1, 2])), [2, 4])))(None)
(lambda _: kAssert(kEq(functools.reduce(kFn(lambda v_a, v_x: kAdd(v_a, v_x)), [1, 2], 0), 3)))(None)
(lambda _: kAssert(kJoin(["a", "b"], "-") == "a-b"))(None)
(lambda _: kAssert((not False) == True))(None)
(lambda _: kAssert(kRoundTo(1.25, 1) == 1.3))(None)
