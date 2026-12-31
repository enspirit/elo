

(lambda _: kAssert(kEq((v_f := (v_x := 1, lambda v_n: kAdd(v_n, v_x))[-1], v_g := (v_x__2 := 10, v_x__2)[-1], kAdd(kApply(v_f, 0), v_g))[-1], 11)))(None)
(lambda _: kAssert(kEq((v_f := (v_x := 1, lambda v_n: v_x)[-1], v_g := (v_x__2 := 2, lambda v_n: v_x__2)[-1], [kApply(v_f, 0), kApply(v_g, 0)])[-1], [1, 2])))(None)
(lambda _: kAssert(kEq((v_r := {"f": (v_x := 1, lambda v_n: v_x)[-1], "g": (v_x__2 := 2, lambda v_n: v_x__2)[-1]}, kAdd(kMul(kApply(kMember(v_r, "f"), 0), 10), kApply(kMember(v_r, "g"), 0)))[-1], 12)))(None)
(lambda _: kAssert(kEq((v_fs := [(v_x := 1, lambda v_n: v_x)[-1], (v_x__2 := 2, lambda v_n: v_x__2)[-1]], list(map(kFn(lambda v_f: kApply(v_f, 0)), v_fs)))[-1], [1, 2])))(None)
(lambda _: kAssert(kEq((v_f := (v_a := 1, v_x := kPlus(v_a, 1), lambda v_n: v_x)[-1], v_g := (v_a__2 := 5, v_x__2 := kPlus(v_a__2, 1), v_x__2)[-1], kApply(v_f, 0))[-1], 2)))(None)

(lambda _: kAssert(kEq((v_f := (v_x := lambda v_n: 0, lambda v_n: ((1) if (kLte(v_n, 1)) else (kMul(v_n, kApply(v_x, kSub(v_n, 1))))))[-1], v_g := (v_x__2 := v_f, 0)[-1], kApply(v_f, 20))[-1], 0)))(None)

(lambda _: kAssert(kEq((v_f := (v_x := 7, lambda v_y: v_x % 2)[-1], v_g := (v_x__2 := "%5d|", v_x__2)[-1], kApply(v_f, 0))[-1], 1)))(None)
(lambda _: kAssert(kEq((v_f := (v_x := 7, lambda v_y: kAdd(kMod(v_y, 2), v_x))[-1], v_g := (v_x__2 := "%5d|", v_x__2)[-1], kApply(v_f, 3))[-1], 8)))(None)
(lambda _: kAssert(kEq((v_f := (v_x := 2, lambda v_y: kTimes(v_x, 3))[-1], v_g := (v_x__2 := "ab", v_x__2)[-1], kApply(v_f, 0))[-1], 6)))(None)
(lambda _: kAssert(kEq((v_f := (v_x := 2, lambda v_y: kMul(v_x, v_y))[-1], v_g := (v_x__2 := "ab", v_x__2)[-1], kApply(v_f, 3))[-1], 6)))(None)

(lambda _: kAssert(kEq(kAdd((v_y := 0, v_y)[-1], (v_mk := lambda v_n: (v_y__2 := v_n, lambda v_z: v_y__2)[-1], v_a := kApply(v_mk, 1), v_b := kApply(v_mk, 2), kAdd(kMul(kApply(v_a, 0), 10), kApply(v_b, 0)))[-1]), 12)))(None)

(lambda _: kAssert(kEq((v_f := (((v_x := 1, lambda v_n: v_x)[-1]) if (1 < 2) else ((v_x__2 := 2, lambda v_n: v_x__2)[-1])), v_g := (v_x__3 := 3, v_x__3)[-1], kApply(v_f, 0))[-1], 1)))(None)
(lambda _: kAssert(kEq((v_f := (v_x := 1, lambda v_n: ((_alt0) if (_alt0 := None) is not None else (v_x)))[-1], kAdd(((_alt0) if (_alt0 := None) is not None else ((v_x__2 := 2, v_x__2)[-1])), kApply(v_f, 0)))[-1], 3)))(None)
(lambda _: kAssert(kEq((v_x := (v_y := 1, lambda v_n: v_y)[-1], v_z := (v_y__2 := 2, lambda v_n: v_y__2)[-1], kAdd(kMul(kApply(v_x, 0), 10), kApply(v_z, 0)))[-1], 12)))(None)

(lambda _: kAssert(kEq((v_ok := (v_low := 0, (_p_v_T := pSubtype(pInt, [("constraint failed", None, lambda v_i: kGt(v_i, v_low))]), v_T := lambda v: pRead(_p_v_T, v), lambda v_n: kApply(v_T, v_n))[-1])[-1], v_g := (v_low__2 := 100, v_low__2)[-1], kApply(v_ok, 5))[-1], 5)))(None)

(lambda _: kAssert(kEq((v_f := (v_x := 1, lambda v_n: v_x)[-1], v_g := (v_x__2 := 2, lambda v_n: v_x__2)[-1], v_h := (v_x__2__2 := 3, v_x__2__2)[-1], kAdd(kMul(kApply(v_g, 0), 10), v_h))[-1], 23)))(None)
(lambda _: kAssert(kEq((v_h := (v_x__2 := 3, lambda v_n: v_x__2)[-1], v_f := (v_x := 1, v_x__3 := 2, v_x__3)[-1], kApply(v_h, 0))[-1], 3)))(None)
(lambda _: kAssert(kEq((v_f := (v_x := 1, lambda v_n: v_x)[-1], v_g := (v_x__2 := 2, lambda v_x__2__2: kAdd(v_x__2, v_x__2__2))[-1], kAdd(kApply(v_g, 10), kApply(v_f, 0)))[-1], 13)))(None)
