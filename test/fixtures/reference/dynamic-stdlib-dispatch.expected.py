
















(lambda _: kAssert(kEq((v_f := lambda v_s: v_s.strip(), kApply(v_f, "  a  "))[-1], "a")))(None)
(lambda _: kAssert(kEq((v_f := lambda v_s: v_s.lstrip(), kApply(v_f, "  a"))[-1], "a")))(None)
(lambda _: kAssert(kEq((v_f := lambda v_s: v_s.rstrip(), kApply(v_f, "a  "))[-1], "a")))(None)
(lambda _: kAssert(kEq((v_f := lambda v_s: (len(v_s) == 0), kApply(v_f, ""))[-1], True)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_s: (len(v_s.strip()) == 0), kApply(v_f, "  "))[-1], True)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_s: v_s + "b", kApply(v_f, "a"))[-1], "ab")))(None)
(lambda _: kAssert(kEq((v_f := lambda v_s: v_s.startswith("ab"), kApply(v_f, "abc"))[-1], True)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_s: v_s.endswith("bc"), kApply(v_f, "abc"))[-1], True)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_s: kIndexOf(v_s, "b"), kApply(v_f, "abc"))[-1], 1)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_s: kSplit(v_s, ","), kApply(v_f, "a,b"))[-1], ["a", "b"])))(None)
(lambda _: kAssert(kEq((v_f := lambda v_s: kSubstring(v_s, 1, 2), kApply(v_f, "abcd"))[-1], "bc")))(None)
(lambda _: kAssert(kEq((v_f := lambda v_s: v_s[1:3], kApply(v_f, "abcd"))[-1], "bc")))(None)
(lambda _: kAssert(kEq((v_f := lambda v_s: v_s.replace("a", "z", 1), kApply(v_f, "aba"))[-1], "zba")))(None)
(lambda _: kAssert(kEq((v_f := lambda v_s: v_s.replace("a", "z"), kApply(v_f, "aba"))[-1], "zbz")))(None)
(lambda _: kAssert(kEq((v_f := lambda v_s: kPad(v_s, 3, "0", True), kApply(v_f, "7"))[-1], "007")))(None)
(lambda _: kAssert(kEq((v_f := lambda v_s: kPad(v_s, 3, "0", False), kApply(v_f, "7"))[-1], "700")))(None)
(lambda _: kAssert(kEq((v_f := lambda v_s: kMember((lambda s: (lambda _m: {"n": _m.group(1)} if _m else {"n": None})(re.search('id=(.*)$', s) if isinstance(s, str) else None))(v_s), "n"), kApply(v_f, "id=42"))[-1], "42")))(None)


(lambda _: kAssert(kEq((v_f := lambda v_xs: list(map(kFn(lambda v_x: kMul(v_x, 2)), v_xs)), kApply(v_f, [1, 2]))[-1], [2, 4])))(None)
(lambda _: kAssert(kEq((v_f := lambda v_xs: list(filter(kFn(lambda v_x: (v_x > 1)), v_xs)), kApply(v_f, [1, 2]))[-1], [2])))(None)
(lambda _: kAssert(kEq((v_f := lambda v_xs: all(map(kFn(lambda v_x: (v_x > 0)), v_xs)), kApply(v_f, [1, 2]))[-1], True)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_xs: any(map(kFn(lambda v_x: (v_x > 1)), v_xs)), kApply(v_f, [1, 2]))[-1], True)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_xs: next(filter(kFn(lambda v_x: (v_x > 1)), v_xs), None), kApply(v_f, [1, 2]))[-1], 2)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_xs: sorted(v_xs, key=kFn(lambda v_x: kNeg(v_x))), kApply(v_f, [1, 2]))[-1], [2, 1])))(None)
(lambda _: kAssert(kEq((v_f := lambda v_xs: functools.reduce(kFn(lambda v_a, v_x: kAdd(v_a, v_x)), v_xs, 0), kApply(v_f, [1, 2]))[-1], 3)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_xs: "-".join(v_xs), kApply(v_f, ["a", "b"]))[-1], "a-b")))(None)


(lambda _: kAssert(kEq((v_f := lambda v_b: not v_b, kApply(v_f, False))[-1], True)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_n: kPos(v_n), kApply(v_f, 3))[-1], 3)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: kRoundTo(v_x, 1), kApply(v_f, 1.25))[-1], 1.3)))(None)


(lambda _: kAssert("  a  ".strip() == "a"))(None)
(lambda _: kAssert((len("  ".strip()) == 0) == True))(None)
(lambda _: kAssert("a" + "b" == "ab"))(None)
(lambda _: kAssert(kEq(kIndexOf("abc", "b"), 1)))(None)
(lambda _: kAssert(kSubstring("abcd", 1, 2) == "bc"))(None)
(lambda _: kAssert("aba".replace("a", "z") == "zbz"))(None)
(lambda _: kAssert(kPad("7", 3, "0", True) == "007"))(None)
(lambda _: kAssert(kEq(kMember((lambda s: (lambda _m: {"n": _m.group(1)} if _m else {"n": None})(re.search('id=(.*)$', s) if isinstance(s, str) else None))("id=42"), "n"), "42")))(None)
(lambda _: kAssert(kEq(list(map(kFn(lambda v_x: kMul(v_x, 2)), [1, 2])), [2, 4])))(None)
(lambda _: kAssert(kEq(functools.reduce(kFn(lambda v_a, v_x: kAdd(v_a, v_x)), [1, 2], 0), 3)))(None)
(lambda _: kAssert("-".join(["a", "b"]) == "a-b"))(None)
(lambda _: kAssert(not False == True))(None)
(lambda _: kAssert(kRoundTo(1.25, 1) == 1.3))(None)
