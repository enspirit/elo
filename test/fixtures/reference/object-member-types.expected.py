












(lambda _: kAssert(kArg(kMember({"a": 1}, "a"), 'Int') == 1))(None)
(lambda _: kAssert(kArg(kMember({"a": 1}, "a"), 'Int') != 2))(None)
(lambda _: kAssert(kArg(kMember({"a": 1.5}, "a"), 'Int', 'Float') == 1.5))(None)
(lambda _: kAssert(kArg(kMember({"a": 1.0}, "a"), 'Int', 'Float') == 1))(None)
(lambda _: kAssert(kArg(kMember({"a": True}, "a"), 'Bool') == True))(None)
(lambda _: kAssert(kArg(kMember({"a": False}, "a"), 'Bool') != True))(None)
(lambda _: kAssert(kArg(kMember({"a": "x"}, "a"), 'String') == "x"))(None)
(lambda _: kAssert(kEq(kArg(kMember({"a": _elo_dt(2024, 1, 15)}, "a"), 'DateTime'), _elo_dt(2024, 1, 15))))(None)
(lambda _: kAssert(kEq(kArg(kMember({"a": _elo_dt(2024, 1, 15, 10, 30, 0)}, "a"), 'DateTime'), _elo_dt(2024, 1, 15, 10, 30, 0))))(None)


(lambda _: kAssert(kPlus(kArg(kMember({"a": 1}, "a"), 'Int'), 1) == 2))(None)
(lambda _: kAssert(kMinus(kArg(kMember({"a": 7}, "a"), 'Int'), 2) == 5))(None)
(lambda _: kAssert(kTimes(kArg(kMember({"a": 3}, "a"), 'Int'), 3) == 9))(None)
(lambda _: kAssert(kArg(kMember({"a": 10}, "a"), 'Int') / 4 == 2.5))(None)
(lambda _: kAssert(kPlus(kArg(kMember({"a": 1, "b": 2}, "a"), 'Int'), kArg(kMember({"a": 1, "b": 2}, "b"), 'Int')) == 3))(None)


(lambda _: kAssert(kCat(kArg(kMember({"a": "x", "b": "y"}, "a"), 'String'), kArg(kMember({"a": "x", "b": "y"}, "b"), 'String')) == "xy"))(None)


(lambda _: kAssert(kArg(kMember({"a": 10}, "a"), 'Int') > 9))(None)
(lambda _: kAssert(kArg(kMember({"a": 10}, "a"), 'Int') >= 10))(None)
(lambda _: kAssert(kArg(kMember({"a": 10}, "a"), 'Int') < 11))(None)
(lambda _: kAssert(kArg(kMember({"a": 1, "b": 2}, "a"), 'Int') < kArg(kMember({"a": 1, "b": 2}, "b"), 'Int')))(None)

(lambda _: kAssert(kLt(kArg(kMember({"a": "a", "b": "b"}, "a"), 'String'), kArg(kMember({"a": "a", "b": "b"}, "b"), 'String'))))(None)




(lambda _: kAssert(kArg(kMember({"a": "x"}, "a"), 'String').upper() == "X"))(None)
(lambda _: kAssert(kArg(kMember({"a": " x "}, "a"), 'String').strip() == "x"))(None)


(lambda _: kAssert(kArg((v_o := {"n": 10}, kMember(v_o, "n"))[-1], 'Int') == 10))(None)
(lambda _: kAssert((v_o := {"n": 10}, kPlus(kArg(kMember(v_o, "n"), 'Int'), 5))[-1] == 15))(None)
(lambda _: kAssert((v_o := {"x": "12"}, kInt(((_alt0) if (_alt0 := kMember(v_o, "x")) is not None else (0))))[-1] == 12))(None)






(lambda _: kAssert(kArg((v_o := {"n": 10}, v_n := kMember(v_o, "n"), v_n)[-1], 'Int') == 10))(None)
(lambda _: kAssert((v_o := {"n": 10}, v_n := kMember(v_o, "n"), kPlus(kArg(v_n, 'Int'), 5))[-1] == 15))(None)
(lambda _: kAssert((v_o := {"n": 10}, v_n := kMember(v_o, "n"), v_m := v_n, kTimes(kArg(v_m, 'Int'), 2))[-1] == 20))(None)
(lambda _: kAssert((v_o := {"n": 10}, v_n := kMember(v_o, "n"), v_m := v_n, kArg(v_m, 'Int') > 9)[-1] == True))(None)
(lambda _: kAssert(kArg((v_o := {"f": 1.5}, v_f := kMember(v_o, "f"), v_f)[-1], 'Int', 'Float') == 1.5))(None)
(lambda _: kAssert(kArg((v_o := {"b": True}, v_b := kMember(v_o, "b"), v_b)[-1], 'Bool') == True))(None)
(lambda _: kAssert(kEq(kArg((v_o := {"d": _elo_dt(2024, 1, 15)}, v_d := kMember(v_o, "d"), v_d)[-1], 'DateTime'), _elo_dt(2024, 1, 15))))(None)

(lambda _: kAssert((v_o := {"s": "x"}, v_s := kMember(v_o, "s"), kCat(kArg(v_s, 'String'), "-a"))[-1] == "x-a"))(None)
(lambda _: kAssert((v_o := {"s": "a", "t": "b"}, v_s := kMember(v_o, "s"), v_t := kMember(v_o, "t"), kLt(kArg(v_s, 'String'), kArg(v_t, 'String')))[-1] == True))(None)
