
(lambda _: kAssert(kEq((v_f := lambda v_x, v_y: kSub(v_x, v_y), kApply(v_f, _elo_dt(2024, 1, 31, 0, 0, 0), _elo_dt(2024, 1, 15)))[-1], EloDuration.from_iso("P16D"))))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x, v_y: kSub(v_x, v_y), kApply(v_f, _elo_dt(2024, 1, 16), _elo_dt(2024, 1, 15, 12, 0, 0)))[-1], EloDuration.from_iso("PT12H"))))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x, v_y: kSub(v_x, v_y), kApply(v_f, _elo_dt(2024, 1, 15), _elo_dt(2024, 1, 15, 6, 0, 0)))[-1], kSub(EloDuration.from_iso("PT0S"), EloDuration.from_iso("PT6H")))))(None)
