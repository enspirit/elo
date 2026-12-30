








(lambda _: kAssert((v_t := kNow("UTC"), kEq(_elo_start_of_day(v_t), kToday("UTC")))[-1]))(None)
(lambda _: kAssert((v_t := kNow("UTC"), kEq(kParseDate(v_t, "UTC"), kToday("UTC")))[-1]))(None)
(lambda _: kAssert(kNow("UTC").day == kToday("UTC").day))(None)
(lambda _: kAssert(kNow("UTC").month == kToday("UTC").month))(None)
(lambda _: kAssert(kNow("UTC").year == kToday("UTC").year))(None)



(lambda _: kAssert((v_t := kNow("UTC"), kSub(v_t, _elo_start_of_day(v_t)).in_hours() >= v_t.hour)[-1]))(None)
(lambda _: kAssert((v_t := kNow("UTC"), kSub(v_t, _elo_start_of_day(v_t)).in_hours() < kPlus(v_t.hour, 1))[-1]))(None)


(lambda _: kAssert((v_t := kNow("UTC"), kSub(v_t, _elo_start_of_day(v_t)).in_minutes() >= kPlus(kTimes(v_t.hour, 60), v_t.minute))[-1]))(None)
(lambda _: kAssert((v_t := kNow("UTC"), kSub(v_t, _elo_start_of_day(v_t)).in_minutes() < kPlus(kPlus(kTimes(v_t.hour, 60), v_t.minute), 1))[-1]))(None)
