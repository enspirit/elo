(lambda _: kAssert(((v_f := lambda v_x: kMember((lambda _m: {"name": _m[0]} if _m is not None else {"name": None})(kExtract(v_x, ["", ""])), "name"), kApply(v_f, None))[-1] is None)))(None)
(lambda _: kAssert(((v_f := lambda v_x: kMember((lambda _m: {"name": _m[0]} if _m is not None else {"name": None})(kExtract(v_x, ["", ""])), "name"), kApply(v_f, 5))[-1] is None)))(None)
