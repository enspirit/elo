



















(lambda _: kAssert(kEq((v_f := lambda v_a, v_b: kAdd(v_a, v_b), kApply(v_f, [1, 2], [3, 4]))[-1], [1, 2, 3, 4])))(None)
(lambda _: kAssert(kEq((v_f := lambda v_a, v_b: kAdd(v_a, v_b), kApply(v_f, ["a"], ["b", "c"]))[-1], ["a", "b", "c"])))(None)
(lambda _: kAssert(kEq((v_f := lambda v_a, v_b: kAdd(v_a, v_b), kApply(v_f, [], [1]))[-1], [1])))(None)
(lambda _: kAssert(kEq(len(kArg((v_f := lambda v_a, v_b: kAdd(v_a, v_b), kApply(v_f, [1, 2], [3, 4]))[-1], 'List')), 4)))(None)


(lambda _: kAssert(kEq((v_f := lambda v_a, v_b: kAdd(v_a, v_b), kApply(v_f, "ab", "cd"))[-1], "abcd")))(None)
(lambda _: kAssert(kEq((v_f := lambda v_a, v_b: kAdd(v_a, v_b), kApply(v_f, 1, 2))[-1], 3)))(None)


(lambda _: kAssert(kEq((v_f := lambda v_a, v_b: kAdd(v_a, v_b), kApply(v_f, EloDuration.from_iso("P1D"), _elo_dt(2024, 1, 15)))[-1], _elo_dt(2024, 1, 16))))(None)
(lambda _: kAssert(kEq((v_f := lambda v_a, v_b: kAdd(v_a, v_b), kApply(v_f, EloDuration.from_iso("PT1H"), _elo_dt(2024, 1, 15, 10, 0, 0)))[-1], _elo_dt(2024, 1, 15, 11, 0, 0))))(None)
(lambda _: kAssert(kEq((v_f := lambda v_a, v_b: kAdd(v_a, v_b), kApply(v_f, _elo_dt(2024, 1, 15), EloDuration.from_iso("P1D")))[-1], _elo_dt(2024, 1, 16))))(None)
(lambda _: kAssert(kEq((v_f := lambda v_a, v_b: kAdd(v_a, v_b), kApply(v_f, EloDuration.from_iso("P1D"), EloDuration.from_iso("P2D")))[-1], EloDuration.from_iso("P3D"))))(None)


(lambda _: kAssert(kTypeOf((v_f := lambda v_a, v_b: kDiv(v_a, v_b), kApply(v_f, EloDuration.from_iso("P2D"), 2))[-1]) == "Duration"))(None)
(lambda _: kAssert(kEq((v_f := lambda v_a, v_b: kDiv(v_a, v_b), kApply(v_f, EloDuration.from_iso("P2D"), 2))[-1], EloDuration.from_iso("P1D"))))(None)
(lambda _: kAssert(kTypeOf((v_f := lambda v_a, v_b: kMul(v_a, v_b), kApply(v_f, EloDuration.from_iso("P1D"), 2))[-1]) == "Duration"))(None)
(lambda _: kAssert(kEq((v_f := lambda v_a, v_b: kMul(v_a, v_b), kApply(v_f, EloDuration.from_iso("P1D"), 2))[-1], EloDuration.from_iso("P2D"))))(None)
(lambda _: kAssert(kEq((v_f := lambda v_a, v_b: kDiv(v_a, v_b), kApply(v_f, 5, 2))[-1], 2.5)))(None)


(lambda _: kAssert(kEq((v_f := lambda v_i: kParseDuration(v_i), kApply(v_f, EloInterval(_elo_dt(2024, 1, 1, 10, 0, 0), _elo_dt(2024, 1, 1, 12, 0, 0))))[-1], EloDuration.from_iso("PT2H"))))(None)
(lambda _: kAssert(kEq((v_f := lambda v_i: kParseDuration(v_i), kApply(v_f, EloInterval(_elo_dt(2024, 1, 1, 0, 0, 0), _elo_dt(2024, 1, 2, 0, 0, 0))))[-1], EloDuration.from_iso("P1D"))))(None)
(lambda _: kAssert(kEq((v_f := lambda v_d: kParseDuration(v_d), kApply(v_f, EloDuration.from_iso("P1D")))[-1], EloDuration.from_iso("P1D"))))(None)
(lambda _: kAssert(kEq(kAdd(_elo_dt(2024, 1, 15), EloDuration.from_timedelta(EloInterval(_elo_dt(2024, 1, 1), _elo_dt(2024, 2, 1)).end - EloInterval(_elo_dt(2024, 1, 1), _elo_dt(2024, 2, 1)).start)), _elo_dt(2024, 2, 15))))(None)
(lambda _: kAssert(kEq((v_f := lambda v_i: kAdd(_elo_dt(2024, 1, 15), kParseDuration(v_i)), kApply(v_f, EloInterval(_elo_dt(2024, 1, 1), _elo_dt(2024, 2, 1))))[-1], _elo_dt(2024, 2, 15))))(None)
(lambda _: kAssertFails(lambda : (_p_v_T := pSchema([], "typed", pAny), v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, _elo_dt(2024, 1, 15)))[-1]))(None)
(lambda _: kAssertFails(lambda : (v_f := lambda v_i: v_i, (_p_v_T := pSchema([], "ignored", None), v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, kApply(v_f, EloDuration.from_iso("P1D"))))[-1])[-1]))(None)
(lambda _: kAssert((kArg((_p_v_T := pDuration, v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, EloInterval(_elo_dt(2024, 1, 1, 10, 0, 0), _elo_dt(2024, 1, 1, 12, 0, 0))))[-1], 'Duration') == EloDuration.from_iso("PT2H"))))(None)
(lambda _: kAssert((kArg((_p_v_T := pSchema([("d", pDuration, False)], "closed", None), v_T := lambda v: pUnwrap(_p_v_T(v, '')), kMember(kApply(v_T, {"d": EloInterval(_elo_dt(2024, 1, 1), _elo_dt(2024, 1, 2))}), "d"))[-1], 'Duration') == EloDuration.from_iso("P1D"))))(None)
(lambda _: kAssert(kEq((v_f := lambda v_s: kParseDuration(v_s), kApply(v_f, "PT2H"))[-1], EloDuration.from_iso("PT2H"))))(None)


(lambda _: kAssert(kEq(kCat([1, 2], [3, 4]), [1, 2, 3, 4])))(None)
(lambda _: kAssert(kEq(kCat(["a"], ["b", "c"]), ["a", "b", "c"])))(None)
(lambda _: kAssert(kCat("ab", "cd") == "abcd"))(None)
(lambda _: kAssert(kEq(kAdd(EloDuration.from_iso("P1D"), _elo_dt(2024, 1, 15)), _elo_dt(2024, 1, 16))))(None)
(lambda _: kAssert(kEq(kAdd(EloDuration.from_iso("PT1H"), _elo_dt(2024, 1, 15, 10, 0, 0)), _elo_dt(2024, 1, 15, 11, 0, 0))))(None)
(lambda _: kAssert(kEq(kAdd(_elo_dt(2024, 1, 15), EloDuration.from_iso("P1D")), _elo_dt(2024, 1, 16))))(None)
(lambda _: kAssert((kAdd(EloDuration.from_iso("P1D"), EloDuration.from_iso("P2D")) == EloDuration.from_iso("P3D"))))(None)
(lambda _: kAssert(kTypeOf(kDiv(EloDuration.from_iso("P2D"), 2)) == "Duration"))(None)
(lambda _: kAssert((kDiv(EloDuration.from_iso("P2D"), 2) == EloDuration.from_iso("P1D"))))(None)
(lambda _: kAssert(kTypeOf(kMul(EloDuration.from_iso("P1D"), 2)) == "Duration"))(None)
(lambda _: kAssert(5 / 2 == 2.5))(None)
(lambda _: kAssert((EloDuration.from_timedelta(EloInterval(_elo_dt(2024, 1, 1, 10, 0, 0), _elo_dt(2024, 1, 1, 12, 0, 0)).end - EloInterval(_elo_dt(2024, 1, 1, 10, 0, 0), _elo_dt(2024, 1, 1, 12, 0, 0)).start) == EloDuration.from_iso("PT2H"))))(None)
(lambda _: kAssert((EloDuration.from_iso("P1D") == EloDuration.from_iso("P1D"))))(None)
(lambda _: kAssert((kParseDuration("PT2H") == EloDuration.from_iso("PT2H"))))(None)
