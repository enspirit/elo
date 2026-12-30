(lambda _: kAssert(kEq(kSortBy([{"p": 2}, {"p": 1}], lambda x: kFetch(x, ["p"])), [{"p": 1}, {"p": 2}])))(None)
(lambda _: kAssert(kEq(kSortBy([{"a": {"n": 3}}, {"a": {"n": 1}}], lambda x: kFetch(x, ["a", "n"])), [{"a": {"n": 1}}, {"a": {"n": 3}}])))(None)
(lambda _: kAssert(kEq((v_f := lambda v_xs: kSortBy(kArg(v_xs, 'List'), lambda x: kFetch(x, ["p"])), kApply(v_f, [{"p": 2}, {"p": 1}]))[-1], [{"p": 1}, {"p": 2}])))(None)
