












(lambda _: kAssert({"a": 1}.get("a") == 1))(None)
(lambda _: kAssert({"a": 1}.get("a") != 2))(None)
(lambda _: kAssert({"a": 1.5}.get("a") == 1.5))(None)
(lambda _: kAssert({"a": 1.0}.get("a") == 1))(None)
(lambda _: kAssert({"a": True}.get("a") == True))(None)
(lambda _: kAssert({"a": False}.get("a") != True))(None)
(lambda _: kAssert({"a": "x"}.get("a") == "x"))(None)
(lambda _: kAssert(kEq({"a": _elo_dt(2024, 1, 15)}.get("a"), _elo_dt(2024, 1, 15))))(None)
(lambda _: kAssert(kEq({"a": _elo_dt(2024, 1, 15, 10, 30, 0)}.get("a"), _elo_dt(2024, 1, 15, 10, 30, 0))))(None)


(lambda _: kAssert({"a": 1}.get("a") + 1 == 2))(None)
(lambda _: kAssert({"a": 7}.get("a") - 2 == 5))(None)
(lambda _: kAssert({"a": 3}.get("a") * 3 == 9))(None)
(lambda _: kAssert({"a": 10}.get("a") / 4 == 2.5))(None)
(lambda _: kAssert({"a": 1, "b": 2}.get("a") + {"a": 1, "b": 2}.get("b") == 3))(None)


(lambda _: kAssert({"a": "x", "b": "y"}.get("a") + {"a": "x", "b": "y"}.get("b") == "xy"))(None)


(lambda _: kAssert({"a": 10}.get("a") > 9))(None)
(lambda _: kAssert({"a": 10}.get("a") >= 10))(None)
(lambda _: kAssert({"a": 10}.get("a") < 11))(None)
(lambda _: kAssert({"a": 1, "b": 2}.get("a") < {"a": 1, "b": 2}.get("b")))(None)

(lambda _: kAssert(({"a": "a", "b": "b"}.get("a") < {"a": "a", "b": "b"}.get("b"))))(None)




(lambda _: kAssert({"a": "x"}.get("a").upper() == "X"))(None)
(lambda _: kAssert({"a": " x "}.get("a").strip() == "x"))(None)


(lambda _: kAssert((v_o := {"n": 10}, v_o.get("n"))[-1] == 10))(None)
(lambda _: kAssert((v_o := {"n": 10}, v_o.get("n") + 5)[-1] == 15))(None)
(lambda _: kAssert((v_o := {"x": "12"}, int(((_alt0) if (_alt0 := v_o.get("x")) is not None else (0))))[-1] == 12))(None)






(lambda _: kAssert((v_o := {"n": 10}, v_n := v_o.get("n"), v_n)[-1] == 10))(None)
(lambda _: kAssert((v_o := {"n": 10}, v_n := v_o.get("n"), v_n + 5)[-1] == 15))(None)
(lambda _: kAssert((v_o := {"n": 10}, v_n := v_o.get("n"), v_m := v_n, v_m * 2)[-1] == 20))(None)
(lambda _: kAssert((v_o := {"n": 10}, v_n := v_o.get("n"), v_m := v_n, v_m > 9)[-1] == True))(None)
(lambda _: kAssert((v_o := {"f": 1.5}, v_f := v_o.get("f"), v_f)[-1] == 1.5))(None)
(lambda _: kAssert((v_o := {"b": True}, v_b := v_o.get("b"), v_b)[-1] == True))(None)
(lambda _: kAssert(kEq((v_o := {"d": _elo_dt(2024, 1, 15)}, v_d := v_o.get("d"), v_d)[-1], _elo_dt(2024, 1, 15))))(None)

(lambda _: kAssert((v_o := {"s": "x"}, v_s := v_o.get("s"), v_s + "-a")[-1] == "x-a"))(None)
(lambda _: kAssert((v_o := {"s": "a", "t": "b"}, v_s := v_o.get("s"), v_t := v_o.get("t"), (v_s < v_t))[-1] == True))(None)
