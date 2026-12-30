


(lambda _: kAssert((v_x := 1, v_x__2 := kPlus(v_x, 1), v_x__2__2 := 100, kPlus(v_x__2, v_x__2__2))[-1] == 102))(None)
(lambda _: kAssert(kEq((v_x := 1, v_x__2 := 2, list(map(kFn(lambda v_x__2__2: kAdd(v_x__2__2, v_x__2)), [1])))[-1], [3])))(None)
(lambda _: kAssert((v_x := 1, v_x__2 := kPlus(v_x, 1), v_x__3 := kPlus(v_x__2, 1), v_x__3)[-1] == 3))(None)
(lambda _: kAssert(kPlus((v_x := 1, v_x__2 := kPlus(v_x, 1), v_x__2)[-1], (v_x := 5, v_x)[-1]) == 7))(None)

(lambda _: kAssert((v_x := 1, kEq(list(map(kFn(lambda v_x: kMul(v_x, 2)), [10])), [20]) and v_x == 1)[-1]))(None)
(lambda _: kAssert((v____2 := 1, v____2)[-1] == 1))(None)

(lambda _: kAssert(kEq(kArg((_p_v_T := pInt, v_T := lambda v: pUnwrap(_p_v_T(v, '')), (_p_v_T__2 := pArray(_p_v_T), v_T__2 := lambda v: pUnwrap(_p_v_T__2(v, '')), kApply(v_T__2, ["1", "2"]))[-1])[-1], 'List'), [1, 2])))(None)
(lambda _: kAssert((v_i := 100, (_p_v_T := pSubtype(pInt, [("constraint failed", None, lambda v_i__2: kGt(v_i__2, 0))]), v_T := lambda v: pUnwrap(_p_v_T(v, '')), kPlus(kArg(kApply(v_T, "5"), 'Int'), v_i))[-1])[-1] == 105))(None)
