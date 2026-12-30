(lambda _: kAssert(kArg((_p_v_X := pString, v_X := lambda v: pUnwrap(_p_v_X(v, '')), kApply(v_X, "hello"))[-1], 'String') == "hello"))(None)
(lambda _: kAssert(kArg((_p_v_X := pInt, v_X := lambda v: pUnwrap(_p_v_X(v, '')), kApply(v_X, "42"))[-1], 'Int') == 42))(None)
(lambda _: kAssert(kEq((_p_v_X := pAny, v_X := lambda v: pUnwrap(_p_v_X(v, '')), kApply(v_X, "anything"))[-1], "anything")))(None)
(lambda _: kAssert(kEq((_p_v_X := pAny, v_X := lambda v: pUnwrap(_p_v_X(v, '')), kApply(v_X, 123))[-1], 123)))(None)
(lambda _: kAssert(kEq(kArg((_p_v_Person := pSchema([("name", pString, False)], "closed", None), v_Person := lambda v: pUnwrap(_p_v_Person(v, '')), kApply(v_Person, {"name": "Alice"}))[-1], 'Tuple'), {"name": "Alice"})))(None)
(lambda _: kAssert(kEq(kArg((_p_v_Person := pSchema([("name", pString, False), ("age", pInt, False)], "closed", None), v_Person := lambda v: pUnwrap(_p_v_Person(v, '')), kApply(v_Person, {"name": "Bob", "age": "30"}))[-1], 'Tuple'), {"name": "Bob", "age": 30})))(None)
(lambda _: kAssert(kEq(kArg((_p_v_Empty := pSchema([], "closed", None), v_Empty := lambda v: pUnwrap(_p_v_Empty(v, '')), kApply(v_Empty, {}))[-1], 'Tuple'), {})))(None)
(lambda _: kAssert(kArg((_p_v_PosInt := pSubtype(pInt, [("constraint failed", None, lambda v_i: kGt(v_i, 0))]), v_PosInt := lambda v: pUnwrap(_p_v_PosInt(v, '')), kApply(v_PosInt, "42"))[-1], 'Int') == 42))(None)
(lambda _: kAssert(kEq(kArg((_p_v_Ints := pArray(pInt), v_Ints := lambda v: pUnwrap(_p_v_Ints(v, '')), kApply(v_Ints, ["1", "2", "3"]))[-1], 'List'), [1, 2, 3])))(None)
(lambda _: kAssert(kEq(kArg((_p_v_Strings := pArray(pString), v_Strings := lambda v: pUnwrap(_p_v_Strings(v, '')), kApply(v_Strings, ["a", "b"]))[-1], 'List'), ["a", "b"])))(None)
(lambda _: kAssert(kEq(kArg((_p_v_People := pArray(pSchema([("name", pString, False)], "closed", None)), v_People := lambda v: pUnwrap(_p_v_People(v, '')), kApply(v_People, [{"name": "Alice"}, {"name": "Bob"}]))[-1], 'List'), [{"name": "Alice"}, {"name": "Bob"}])))(None)
(lambda _: kAssert(kEq((_p_v_T := pUnion([pInt, pString]), v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, "42"))[-1], 42)))(None)
(lambda _: kAssert(kEq((_p_v_T := pUnion([pInt, pString]), v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, "hello"))[-1], "hello")))(None)
(lambda _: kAssert(kEq((_p_v_T := pUnion([pString, pInt]), v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, "42"))[-1], "42")))(None)
(lambda _: kAssert(kEq((_p_v_T := pUnion([pInt, pString, pBool]), v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, True))[-1], True)))(None)
(lambda _: kAssert(kEq(kArg((_p_v_T := pArray(pUnion([pInt, pString])), v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, ["1", "hello", "3"]))[-1], 'List'), [1, "hello", 3])))(None)
(lambda _: kAssert(kEq(kArg((_p_v_Person := pSchema([("age", pSubtype(pInt, [("constraint failed", None, lambda v_i: kGt(v_i, 10))]), False)], "closed", None), v_Person := lambda v: pUnwrap(_p_v_Person(v, '')), kApply(v_Person, {"age": 11}))[-1], 'Tuple'), {"age": 11})))(None)
(lambda _: kAssert(kEq(kArg((_p_v_Person := pSchema([("name", pString, False), ("nickname", pString, True)], "closed", None), v_Person := lambda v: pUnwrap(_p_v_Person(v, '')), kApply(v_Person, {"name": "Alice"}))[-1], 'Tuple'), {"name": "Alice"})))(None)
(lambda _: kAssert(kEq(kArg((_p_v_Person := pSchema([("name", pString, False), ("nickname", pString, True)], "closed", None), v_Person := lambda v: pUnwrap(_p_v_Person(v, '')), kApply(v_Person, {"name": "Bob", "nickname": "Bobby"}))[-1], 'Tuple'), {"name": "Bob", "nickname": "Bobby"})))(None)
(lambda _: kAssert(kEq(kArg((_p_v_Person := pSchema([("name", pString, False), ("age", pInt, True)], "closed", None), v_Person := lambda v: pUnwrap(_p_v_Person(v, '')), kApply(v_Person, {"name": "Eve", "age": "25"}))[-1], 'Tuple'), {"name": "Eve", "age": 25})))(None)
(lambda _: kAssertFails(lambda : (_p_v_X := pInt, v_X := lambda v: pUnwrap(_p_v_X(v, '')), kApply(v_X, "bad"))[-1]))(None)
(lambda _: kAssertFails(lambda : (_p_v_Person := pSchema([("name", pString, False)], "closed", None), v_Person := lambda v: pUnwrap(_p_v_Person(v, '')), kApply(v_Person, "not-an-object"))[-1]))(None)
(lambda _: kAssertFails(lambda : (_p_v_Person := pSchema([("name", pString, False)], "closed", None), v_Person := lambda v: pUnwrap(_p_v_Person(v, '')), kApply(v_Person, None))[-1]))(None)
(lambda _: kAssertFails(lambda : (_p_v_PosInt := pSubtype(pInt, [("constraint failed", None, lambda v_i: kGt(v_i, 0))]), v_PosInt := lambda v: pUnwrap(_p_v_PosInt(v, '')), kApply(v_PosInt, "-5"))[-1]))(None)
(lambda _: kAssertFails(lambda : (_p_v_Ints := pArray(pInt), v_Ints := lambda v: pUnwrap(_p_v_Ints(v, '')), kApply(v_Ints, ["1", "bad", "3"]))[-1]))(None)
(lambda _: kAssertFails(lambda : (_p_v_T := pUnion([pInt, pString]), v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, True))[-1]))(None)
(lambda _: kAssertFails(lambda : (_p_v_Person := pSchema([("age", pSubtype(pInt, [("constraint failed", None, lambda v_i: kGt(v_i, 10))]), False)], "closed", None), v_Person := lambda v: pUnwrap(_p_v_Person(v, '')), kApply(v_Person, {"age": 10}))[-1]))(None)
(lambda _: kAssertFails(lambda : (_p_v_Person := pSchema([("name", pString, False), ("age", pInt, True)], "closed", None), v_Person := lambda v: pUnwrap(_p_v_Person(v, '')), kApply(v_Person, {"name": "Eve", "age": "bad"}))[-1]))(None)


(lambda _: kAssertFails(lambda : (_p_v_Person := pSchema([("name", pString, False)], "closed", None), v_Person := lambda v: pUnwrap(_p_v_Person(v, '')), kApply(v_Person, {"name": "Alice", "extra": "bad"}))[-1]))(None)

(lambda _: kAssert(kEq(kArg((_p_v_Person := pSchema([("name", pString, False)], "ignored", None), v_Person := lambda v: pUnwrap(_p_v_Person(v, '')), kApply(v_Person, {"name": "Alice", "extra": "ignored"}))[-1], 'Tuple'), {"name": "Alice"})))(None)

(lambda _: kAssert(kEq(kArg((_p_v_Person := pSchema([("name", pString, False)], "typed", pInt), v_Person := lambda v: pUnwrap(_p_v_Person(v, '')), kApply(v_Person, {"name": "Alice", "age": "30", "score": "100"}))[-1], 'Tuple'), {"name": "Alice", "age": 30, "score": 100})))(None)
(lambda _: kAssertFails(lambda : (_p_v_Person := pSchema([("name", pString, False)], "typed", pInt), v_Person := lambda v: pUnwrap(_p_v_Person(v, '')), kApply(v_Person, {"name": "Alice", "bad": "not-int"}))[-1]))(None)

(lambda _: kAssert(kEq(kArg((_p_v_Scores := pSchema([], "typed", pInt), v_Scores := lambda v: pUnwrap(_p_v_Scores(v, '')), kApply(v_Scores, {"a": "1", "b": "2"}))[-1], 'Tuple'), {"a": 1, "b": 2})))(None)

(lambda _: kAssert(kEq(kArg((_p_v_Open := pSchema([], "ignored", None), v_Open := lambda v: pUnwrap(_p_v_Open(v, '')), kApply(v_Open, {"a": 1, "b": "two"}))[-1], 'Tuple'), {})))(None)

(lambda _: kAssert(kArg((_p_v_A := pString, v_A := lambda v: pUnwrap(_p_v_A(v, '')), _p_v_B := pInt, v_B := lambda v: pUnwrap(_p_v_B(v, '')), kApply(v_B, "42"))[-1], 'Int') == 42))(None)
(lambda _: kAssert(kArg((_p_v_A := pString, v_A := lambda v: pUnwrap(_p_v_A(v, '')), _p_v_B := pInt, v_B := lambda v: pUnwrap(_p_v_B(v, '')), kApply(v_A, "hello"))[-1], 'String') == "hello"))(None)
(lambda _: kAssert(kEq(kArg((_p_v_Person := pSchema([("name", pString, False), ("age", pSubtype(pInt, [("constraint failed", None, lambda v_i: kGt(v_i, 0))]), False)], "closed", None), v_Person := lambda v: pUnwrap(_p_v_Person(v, '')), _p_v_Persons := pArray(_p_v_Person), v_Persons := lambda v: pUnwrap(_p_v_Persons(v, '')), kApply(v_Persons, [{"name": "Bernard", "age": "18"}, {"name": "Louis", "age": "10"}]))[-1], 'List'), [{"name": "Bernard", "age": 18}, {"name": "Louis", "age": 10}])))(None)
(lambda _: kAssert(kEq(kArg((_p_v_Item := pSchema([("id", pInt, False)], "closed", None), v_Item := lambda v: pUnwrap(_p_v_Item(v, '')), _p_v_Items := pArray(_p_v_Item), v_Items := lambda v: pUnwrap(_p_v_Items(v, '')), kApply(v_Items, [{"id": "1"}, {"id": "2"}]))[-1], 'List'), [{"id": 1}, {"id": 2}])))(None)

(lambda _: kAssert((_p_v_T := pInt, v_T := lambda v: pUnwrap(_p_v_T(v, '')), (v_x := 5, kTimes(v_x, 2))[-1])[-1] == 10))(None)
(lambda _: kAssert((_p_v_T := pInt, v_T := lambda v: pUnwrap(_p_v_T(v, '')), (v_x := 5, v_y := 3, kPlus(v_x, v_y))[-1])[-1] == 8))(None)


(lambda _: kAssert((_p_v_T := pInt, v_T := lambda v: pUnwrap(_p_v_T(v, '')), (v_x := 5, kTimes(v_x, 2))[-1])[-1] == 10))(None)
(lambda _: kAssert((_p_v_T := pInt, v_T := lambda v: pUnwrap(_p_v_T(v, '')), (v_x := 5, (pAssert(v_x > 0, "guard", None, "guard failed"), kTimes(v_x, 2))[-1])[-1])[-1] == 10))(None)
(lambda _: kAssert((_p_v_T := pInt, v_T := lambda v: pUnwrap(_p_v_T(v, '')), (v_x := 5, (pAssert(v_x > 0, "check", None, "check failed"), kTimes(v_x, 2))[-1])[-1])[-1] == 10))(None)
(lambda _: kAssert((v_x := 5, (pAssert(v_x > 0, "guard", None, "guard failed"), kTimes(v_x, 2))[-1])[-1] == 10))(None)
(lambda _: kAssert((v_x := 5, (pAssert(v_x > 0, "check", None, "check failed"), kTimes(v_x, 2))[-1])[-1] == 10))(None)



(lambda _: kAssert(kEq(kArg((_p_v_Ints := pArray(pInt), v_Ints := lambda v: pUnwrap(_p_v_Ints(v, '')), kApply(v_Ints, []))[-1], 'List'), [])))(None)


(lambda _: kAssert(kArg((_p_v_T := pFloat, v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, "3.14"))[-1], 'Int', 'Float') == 3.14))(None)
(lambda _: kAssert(kArg((_p_v_T := pFloat, v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, 42))[-1], 'Int', 'Float') == 42.0))(None)
(lambda _: kAssert(kArg((_p_v_T := pFloat, v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, "1."))[-1], 'Int', 'Float') == 1.0))(None)
(lambda _: kAssert(kArg((_p_v_T := pFloat, v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, "1.e2"))[-1], 'Int', 'Float') == 100.0))(None)
(lambda _: kAssert(kArg((_p_v_T := pFloat, v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, ".5"))[-1], 'Int', 'Float') == 0.5))(None)
(lambda _: kAssert(kArg((_p_v_T := pFloat, v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, "1e3"))[-1], 'Int', 'Float') == 1000.0))(None)
(lambda _: kAssert(kEq(kArg((_p_v_T := pSchema([("a", pFloat, False)], "closed", None), v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, {"a": "1."}))[-1], 'Tuple'), {"a": 1.0})))(None)

(lambda _: kAssert(kEq(kArg((_p_v_Config := pSchema([("enabled", pBool, False)], "closed", None), v_Config := lambda v: pUnwrap(_p_v_Config(v, '')), kApply(v_Config, {"enabled": "true"}))[-1], 'Tuple'), {"enabled": True})))(None)
(lambda _: kAssert(kEq(kArg((_p_v_Config := pSchema([("enabled", pBool, False)], "closed", None), v_Config := lambda v: pUnwrap(_p_v_Config(v, '')), kApply(v_Config, {"enabled": "false"}))[-1], 'Tuple'), {"enabled": False})))(None)

(lambda _: kAssert((_p_v_Event := pSchema([("date", pDateIn("UTC"), False)], "closed", None), v_Event := lambda v: pUnwrap(_p_v_Event(v, '')), kArg(kMember(kApply(v_Event, {"date": "2024-01-15"}), "date"), 'DateTime').year)[-1] == 2024))(None)
(lambda _: kAssertFails(lambda : (_p_v_T := pDateIn("UTC"), v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, "bad"))[-1]))(None)

(lambda _: kAssert((_p_v_Event := pSchema([("date", pDatetimeIn("UTC"), False)], "closed", None), v_Event := lambda v: pUnwrap(_p_v_Event(v, '')), kArg(kMember(kApply(v_Event, {"date": "2024-01-15T10:30:00"}), "date"), 'DateTime').year)[-1] == 2024))(None)

(lambda _: kAssert(kEq(kArg((_p_v_T := pSchema([("a", pSchema([("b", pSchema([("c", pInt, False)], "closed", None), False)], "closed", None), False)], "closed", None), v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, {"a": {"b": {"c": "42"}}}))[-1], 'Tuple'), {"a": {"b": {"c": 42}}})))(None)

(lambda _: kAssert(kEq(kArg((_p_v_T := pSchema([("value", pUnion([pInt, pString]), True)], "closed", None), v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, {"value": "42"}))[-1], 'Tuple'), {"value": 42})))(None)
(lambda _: kAssert(kEq(kArg((_p_v_T := pSchema([("value", pUnion([pInt, pString]), True)], "closed", None), v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, {"value": "hello"}))[-1], 'Tuple'), {"value": "hello"})))(None)
(lambda _: kAssert(kEq(kArg((_p_v_T := pSchema([("value", pUnion([pInt, pString]), True)], "closed", None), v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, {}))[-1], 'Tuple'), {})))(None)

(lambda _: kAssert(kArg((_p_v_NonNeg := pSubtype(pInt, [("constraint failed", None, lambda v_i: kGte(v_i, 0))]), v_NonNeg := lambda v: pUnwrap(_p_v_NonNeg(v, '')), kApply(v_NonNeg, "0"))[-1], 'Int') == 0))(None)

(lambda _: kAssert(kEq(kArg((_p_v_T := pSchema([("x1", pInt, False), ("x2", pInt, False)], "closed", None), v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, {"x1": "1", "x2": "2"}))[-1], 'Tuple'), {"x1": 1, "x2": 2})))(None)

(lambda _: kAssertFails(lambda : (_p_v_Ints := pArray(pInt), v_Ints := lambda v: pUnwrap(_p_v_Ints(v, '')), kApply(v_Ints, [None]))[-1]))(None)
(lambda _: kAssertFails(lambda : (_p_v_Ints := pArray(pInt), v_Ints := lambda v: pUnwrap(_p_v_Ints(v, '')), kApply(v_Ints, ["1", None, "3"]))[-1]))(None)

(lambda _: kAssertFails(lambda : (_p_v_T := pFloat, v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, "bad"))[-1]))(None)

(lambda _: kAssertFails(lambda : (_p_v_T := pBool, v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, "bad"))[-1]))(None)

(lambda _: kAssert(kArg((_p_v_T := pNull, v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, None))[-1], 'Null') == None))(None)
(lambda _: kAssertFails(lambda : (_p_v_T := pNull, v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, "not-null"))[-1]))(None)
(lambda _: kAssertFails(lambda : (_p_v_T := pNull, v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, 42))[-1]))(None)
(lambda _: kAssertFails(lambda : (_p_v_T := pNull, v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, True))[-1]))(None)

(lambda _: kAssert(kEq((_p_v_T := pUnion([pInt, pNull]), v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, None))[-1], None)))(None)
(lambda _: kAssert(kEq((_p_v_T := pUnion([pInt, pNull]), v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, 42))[-1], 42)))(None)
(lambda _: kAssert(kEq((_p_v_T := pUnion([pInt, pNull]), v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, "42"))[-1], 42)))(None)

(lambda _: kAssert(kEq(kArg((_p_v_T := pSchema([("value", pUnion([pInt, pNull]), False)], "closed", None), v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, {"value": None}))[-1], 'Tuple'), {"value": None})))(None)
(lambda _: kAssert(kEq(kArg((_p_v_T := pSchema([("value", pUnion([pInt, pNull]), False)], "closed", None), v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, {"value": 42}))[-1], 'Tuple'), {"value": 42})))(None)


(lambda _: kAssert(kArg((_p_v_PosInt := pSubtype(pInt, [("constraint 'positive' failed", "positive", lambda v_i: kGt(v_i, 0))]), v_PosInt := lambda v: pUnwrap(_p_v_PosInt(v, '')), kApply(v_PosInt, "42"))[-1], 'Int') == 42))(None)
(lambda _: kAssertFails(lambda : (_p_v_PosInt := pSubtype(pInt, [("constraint 'positive' failed", "positive", lambda v_i: kGt(v_i, 0))]), v_PosInt := lambda v: pUnwrap(_p_v_PosInt(v, '')), kApply(v_PosInt, "-5"))[-1]))(None)

(lambda _: kAssert(kArg((_p_v_PosInt := pSubtype(pInt, [("must be positive", "must be positive", lambda v_i: kGt(v_i, 0))]), v_PosInt := lambda v: pUnwrap(_p_v_PosInt(v, '')), kApply(v_PosInt, "42"))[-1], 'Int') == 42))(None)

(lambda _: kAssert(kArg((_p_v_PosEven := pSubtype(pInt, [("constraint 'positive' failed", "positive", lambda v_i: kGt(v_i, 0)), ("constraint 'even' failed", "even", lambda v_i: kEq(kMod(v_i, 2), 0))]), v_PosEven := lambda v: pUnwrap(_p_v_PosEven(v, '')), kApply(v_PosEven, "42"))[-1], 'Int') == 42))(None)
(lambda _: kAssertFails(lambda : (_p_v_PosEven := pSubtype(pInt, [("constraint 'positive' failed", "positive", lambda v_i: kGt(v_i, 0)), ("constraint 'even' failed", "even", lambda v_i: kEq(kMod(v_i, 2), 0))]), v_PosEven := lambda v: pUnwrap(_p_v_PosEven(v, '')), kApply(v_PosEven, "41"))[-1]))(None)
(lambda _: kAssertFails(lambda : (_p_v_PosEven := pSubtype(pInt, [("constraint 'positive' failed", "positive", lambda v_i: kGt(v_i, 0)), ("constraint 'even' failed", "even", lambda v_i: kEq(kMod(v_i, 2), 0))]), v_PosEven := lambda v: pUnwrap(_p_v_PosEven(v, '')), kApply(v_PosEven, "-2"))[-1]))(None)

(lambda _: kAssert(kArg((_p_v_T := pSubtype(pInt, [("constraint failed", None, lambda v_i: kGt(v_i, 0)), ("constraint 'even' failed", "even", lambda v_i: kEq(kMod(v_i, 2), 0))]), v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, "42"))[-1], 'Int') == 42))(None)

(lambda _: kAssert(kEq(kArg((_p_v_Person := pSchema([("age", pSubtype(pInt, [("constraint 'adult' failed", "adult", lambda v_a: kGte(v_a, 18))]), False)], "closed", None), v_Person := lambda v: pUnwrap(_p_v_Person(v, '')), kApply(v_Person, {"age": 18}))[-1], 'Tuple'), {"age": 18})))(None)
(lambda _: kAssertFails(lambda : (_p_v_Person := pSchema([("age", pSubtype(pInt, [("constraint 'adult' failed", "adult", lambda v_a: kGte(v_a, 18))]), False)], "closed", None), v_Person := lambda v: pUnwrap(_p_v_Person(v, '')), kApply(v_Person, {"age": 17}))[-1]))(None)

(lambda _: kAssert((kArg(kMember((_p_v_T := pSchema([("d", pDuration, False)], "closed", None), v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, {"d": "P1D"}))[-1], "d"), 'Duration') == EloDuration.from_iso("P1D"))))(None)
(lambda _: kAssert((kArg(kMember((_p_v_T := pSchema([("d", pDuration, False)], "closed", None), v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, {"d": "PT2H30M"}))[-1], "d"), 'Duration') == EloDuration.from_iso("PT2H30M"))))(None)

(lambda _: kAssert((kArg(kMember((_p_v_T := pSchema([("d", pDuration, False)], "closed", None), v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, {"d": EloDuration.from_iso("P1D")}))[-1], "d"), 'Duration') == EloDuration.from_iso("P1D"))))(None)

(lambda _: kAssert(kArg(kMember((_p_v_T := pSchema([("d", pDuration, False)], "closed", None), v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, {"d": "P2D"}))[-1], "d"), 'Duration').in_days() == 2.0))(None)
(lambda _: kAssert(kArg(kMember((_p_v_T := pSchema([("d", pDuration, False)], "closed", None), v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, {"d": "PT90M"}))[-1], "d"), 'Duration').in_hours() == 1.5))(None)
(lambda _: kAssert((kAdd(kArg(kMember((_p_v_T := pSchema([("d", pDuration, False)], "closed", None), v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, {"d": "P1D"}))[-1], "d"), 'Duration'), EloDuration.from_iso("P1D")) == EloDuration.from_iso("P2D"))))(None)

(lambda _: kAssertFails(lambda : (_p_v_T := pSchema([("d", pDuration, False)], "closed", None), v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, {"d": "nope"}))[-1]))(None)

(lambda _: kAssert(kEq(kMember((_p_v_T := pSchema([("d", pData, False)], "closed", None), v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, {"d": "[1, 2]"}))[-1], "d"), [1, 2])))(None)
(lambda _: kAssert(kEq(kMember((_p_v_T := pSchema([("d", pData, False)], "closed", None), v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, {"d": [1, 2]}))[-1], "d"), [1, 2])))(None)
(lambda _: kAssert(kEq(kMember((_p_v_T := pSchema([("d", pData, False)], "closed", None), v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, {"d": "{\"a\": 1}"}))[-1], "d"), {"a": 1})))(None)
(lambda _: kAssert(kEq(kMember((_p_v_T := pSchema([("d", pData, False)], "closed", None), v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, {"d": 42}))[-1], "d"), 42)))(None)

(lambda _: kAssertFails(lambda : (_p_v_T := pSchema([("d", pData, False)], "closed", None), v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, {"d": "{oops"}))[-1]))(None)

(lambda _: kAssert(kEq(kArg((_p_v_T := pInt, v_T := lambda v: pUnwrap(_p_v_T(v, '')), (_p_v_T__2 := pArray(_p_v_T), v_T__2 := lambda v: pUnwrap(_p_v_T__2(v, '')), kApply(v_T__2, ["1"]))[-1])[-1], 'List'), [1])))(None)


(lambda _: kAssert(kEq((v_f := (_p_v_T := pInt, v_T := lambda v: pUnwrap(_p_v_T(v, '')), lambda v_x: kApply(v_T, v_x))[-1], (_p_v_T__2 := pString, v_T__2 := lambda v: pUnwrap(_p_v_T__2(v, '')), kApply(v_f, "1"))[-1])[-1], 1)))(None)

(lambda _: kAssert(kEq((v_a := (_p_v_T := pInt, v_T := lambda v: pUnwrap(_p_v_T(v, '')), kApply(v_T, "1"))[-1], v_b := (_p_v_T__2 := pArray(pInt), v_T__2 := lambda v: pUnwrap(_p_v_T__2(v, '')), kApply(v_T__2, ["2"]))[-1], [v_a, v_b])[-1], [1, [2]])))(None)
(lambda _: kAssert(kEq((v_f := (_p_v_T := pInt, v_T := lambda v: pUnwrap(_p_v_T(v, '')), lambda v_x: kApply(v_T, v_x))[-1], v_g := (_p_v_T__2 := pArray(pInt), v_T__2 := lambda v: pUnwrap(_p_v_T__2(v, '')), lambda v_x: kApply(v_T__2, v_x))[-1], [kApply(v_f, "1"), kApply(v_g, ["2"])])[-1], [1, [2]])))(None)

(lambda _: kAssertFails(lambda : (v_f := (_p_v_T := pInt, v_T := lambda v: pUnwrap(_p_v_T(v, '')), lambda v_x: kApply(v_T, v_x))[-1], (_p_v_T__2 := pString, v_T__2 := lambda v: pUnwrap(_p_v_T__2(v, '')), kApply(v_f, "x"))[-1])[-1]))(None)
