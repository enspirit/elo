(lambda _: kAssert(kTypeOf((v_x := _elo_dt(_dt.datetime.now().year, _dt.datetime.now().month, _dt.datetime.now().day), kAdd(v_x, EloDuration.from_iso("P1D")))[-1]) == "DateTime"))(None)
(lambda _: kAssert(kTypeOf((v_d := EloDuration.from_iso("P1D"), kAdd(_elo_dt(_dt.datetime.now().year, _dt.datetime.now().month, _dt.datetime.now().day), v_d))[-1]) == "DateTime"))(None)
(lambda _: kAssert(kTypeOf((v_x := _elo_dt(_dt.datetime.now().year, _dt.datetime.now().month, _dt.datetime.now().day), v_d := EloDuration.from_iso("P1D"), kAdd(v_x, v_d))[-1]) == "DateTime"))(None)
