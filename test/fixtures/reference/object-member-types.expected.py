












(lambda _: kAssert(kMember({"a": 1}, "a") == 1))(None)
(lambda _: kAssert(kMember({"a": 1}, "a") != 2))(None)
(lambda _: kAssert(kMember({"a": 1.5}, "a") == 1.5))(None)
(lambda _: kAssert(kMember({"a": 1.0}, "a") == 1))(None)
(lambda _: kAssert(kMember({"a": True}, "a") == True))(None)
(lambda _: kAssert(kMember({"a": False}, "a") != True))(None)
(lambda _: kAssert(kMember({"a": "x"}, "a") == "x"))(None)
(lambda _: kAssert(kEq(kMember({"a": _elo_dt(2024, 1, 15)}, "a"), _elo_dt(2024, 1, 15))))(None)
(lambda _: kAssert(kEq(kMember({"a": _elo_dt(2024, 1, 15, 10, 30, 0)}, "a"), _elo_dt(2024, 1, 15, 10, 30, 0))))(None)


(lambda _: kAssert(kMember({"a": 1}, "a") + 1 == 2))(None)
(lambda _: kAssert(kMember({"a": 7}, "a") - 2 == 5))(None)
(lambda _: kAssert(kMember({"a": 3}, "a") * 3 == 9))(None)
(lambda _: kAssert(kMember({"a": 10}, "a") / 4 == 2.5))(None)
(lambda _: kAssert(kMember({"a": 1, "b": 2}, "a") + kMember({"a": 1, "b": 2}, "b") == 3))(None)


(lambda _: kAssert(kMember({"a": "x", "b": "y"}, "a") + kMember({"a": "x", "b": "y"}, "b") == "xy"))(None)


(lambda _: kAssert(kMember({"a": 10}, "a") > 9))(None)
(lambda _: kAssert(kMember({"a": 10}, "a") >= 10))(None)
(lambda _: kAssert(kMember({"a": 10}, "a") < 11))(None)
(lambda _: kAssert(kMember({"a": 1, "b": 2}, "a") < kMember({"a": 1, "b": 2}, "b")))(None)

(lambda _: kAssert(kLt(kMember({"a": "a", "b": "b"}, "a"), kMember({"a": "a", "b": "b"}, "b"))))(None)




(lambda _: kAssert(kMember({"a": "x"}, "a").upper() == "X"))(None)
(lambda _: kAssert(kMember({"a": " x "}, "a").strip() == "x"))(None)


(lambda _: kAssert((v_o := {"n": 10}, kMember(v_o, "n"))[-1] == 10))(None)
(lambda _: kAssert((v_o := {"n": 10}, kMember(v_o, "n") + 5)[-1] == 15))(None)
(lambda _: kAssert((v_o := {"x": "12"}, kInt(((_alt0) if (_alt0 := kMember(v_o, "x")) is not None else (0))))[-1] == 12))(None)






(lambda _: kAssert((v_o := {"n": 10}, v_n := kMember(v_o, "n"), v_n)[-1] == 10))(None)
(lambda _: kAssert((v_o := {"n": 10}, v_n := kMember(v_o, "n"), v_n + 5)[-1] == 15))(None)
(lambda _: kAssert((v_o := {"n": 10}, v_n := kMember(v_o, "n"), v_m := v_n, v_m * 2)[-1] == 20))(None)
(lambda _: kAssert((v_o := {"n": 10}, v_n := kMember(v_o, "n"), v_m := v_n, v_m > 9)[-1] == True))(None)
(lambda _: kAssert((v_o := {"f": 1.5}, v_f := kMember(v_o, "f"), v_f)[-1] == 1.5))(None)
(lambda _: kAssert((v_o := {"b": True}, v_b := kMember(v_o, "b"), v_b)[-1] == True))(None)
(lambda _: kAssert(kEq((v_o := {"d": _elo_dt(2024, 1, 15)}, v_d := kMember(v_o, "d"), v_d)[-1], _elo_dt(2024, 1, 15))))(None)

(lambda _: kAssert((v_o := {"s": "x"}, v_s := kMember(v_o, "s"), v_s + "-a")[-1] == "x-a"))(None)
(lambda _: kAssert((v_o := {"s": "a", "t": "b"}, v_s := kMember(v_o, "s"), v_t := kMember(v_o, "t"), kLt(v_s, v_t))[-1] == True))(None)
