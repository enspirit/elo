(lambda _: kAssert(kEq((v_f := lambda v_x: kArg(kArg(v_x, 'Interval').start, 'DateTime').hour, kApply(v_f, kSpan(_elo_dt(2024, 1, 15), _elo_dt(2024, 1, 17))))[-1], 0)))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: _elo_end_of_day(kArg(kArg(v_x, 'Interval').end, 'DateTime')), kApply(v_f, kSpan(_elo_dt(2024, 1, 15), _elo_dt(2024, 1, 17))))[-1], _elo_end_of_day(_elo_dt(2024, 1, 17)))))(None)
