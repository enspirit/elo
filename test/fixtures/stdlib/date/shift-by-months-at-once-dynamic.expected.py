(lambda _: kAssert(kEq((v_f := lambda v_x, v_y: kAdd(v_x, v_y), kApply(v_f, _elo_dt(2024, 2, 29), EloDuration.from_iso("P1Y2M")))[-1], _elo_dt(2025, 4, 29))))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x, v_y: kAdd(v_x, v_y), kApply(v_f, EloDuration.from_iso("P1Y2M"), _elo_dt(2024, 2, 29)))[-1], _elo_dt(2025, 4, 29))))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x, v_y: kSub(v_x, v_y), kApply(v_f, _elo_dt(2024, 2, 29), EloDuration.from_iso("P1Y2M")))[-1], _elo_dt(2022, 12, 29))))(None)
