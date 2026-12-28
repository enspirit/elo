





(lambda _: kAssert(kAssertFails(lambda : kApply(lambda v_p: functools.reduce(kFn((lambda a, i: a[i] if isinstance(a, list) and isinstance(i, int) and not isinstance(i, bool) and 0 <= i < len(a) else None)(v_p, 0)), ["6 * 7"], 1), ["instance_eval"]))))(None)
(lambda _: kAssert(kAssertFails(lambda : functools.reduce(kFn(kFetch(["instance_eval"], [0])), ["1 + 1"], ""))))(None)
(lambda _: kAssert(kAssertFails(lambda : kApply(lambda v_p: list(map(kFn((lambda a, i: a[i] if isinstance(a, list) and isinstance(i, int) and not isinstance(i, bool) and 0 <= i < len(a) else None)(v_p, 0)), ["1 + 1"])), ["instance_eval"]))))(None)
