
(lambda _: kAssert((kSub(_elo_dt(2024, 1, 31, 0, 0, 0), _elo_dt(2024, 1, 15)) == EloDuration.from_iso("P16D"))))(None)
(lambda _: kAssert((kSub(_elo_dt(2024, 1, 16), _elo_dt(2024, 1, 15, 12, 0, 0)) == EloDuration.from_iso("PT12H"))))(None)
(lambda _: kAssert((kSub(_elo_dt(2024, 1, 15), _elo_dt(2024, 1, 15, 6, 0, 0)) == kSub(EloDuration.from_iso("PT0S"), EloDuration.from_iso("PT6H")))))(None)
(lambda _: kAssert(kTypeOf(kSub(_elo_dt(2024, 1, 31, 0, 0, 0), _elo_dt(2024, 1, 15))) == "Duration"))(None)
(lambda _: kAssert(kSub(_elo_start_of_day(_elo_end_of_month(_elo_dt(2024, 2, 10))), _elo_dt(2024, 2, 10)).in_days() == 19))(None)
