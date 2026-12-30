(lambda _: kAssert(kTypeOf((v_x := kToday("UTC"), kAdd(v_x, EloDuration.from_iso("P1D")))[-1]) == "DateTime"))(None)
(lambda _: kAssert(kTypeOf((v_d := EloDuration.from_iso("P1D"), kAdd(kToday("UTC"), v_d))[-1]) == "DateTime"))(None)
(lambda _: kAssert(kTypeOf((v_x := kToday("UTC"), v_d := EloDuration.from_iso("P1D"), kAdd(v_x, v_d))[-1]) == "DateTime"))(None)
