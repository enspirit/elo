








(lambda _: kAssert(kEq(kFetch({"instance_eval": 1}, ["instance_eval"]), 1)))(None)
(lambda _: kAssert(kEq(functools.reduce(kFn(lambda v_acc, v_x: v_acc), ["6 * 7"], 1), 1)))(None)
(lambda _: kAssert(kEq(list(map(kFn(lambda v_x: v_x), ["1 + 1"])), ["1 + 1"])))(None)
(lambda _: kAssert(kEq((v_f := lambda v_x: v_x, list(map(kRun(v_f), ["1 + 1"])))[-1], ["1 + 1"])))(None)
