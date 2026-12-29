(lambda _: kAssert(kEq(kMember((lambda _m: {"x": _m[0]} if _m is not None else {"x": None})(kExtract("a b", ["a ", ""])), "x"), "b")))(None)
(lambda _: kAssert(kEq(kMember((lambda _m: {"y": _m[0]} if _m is not None else {"y": None})(kExtract("c d", ["c ", ""])), "y"), "d")))(None)
(lambda _: kAssert((kMember((lambda _m: {"x": _m[0]} if _m is not None else {"x": None})(kExtract("nomatch", ["a ", ""])), "x") is None)))(None)
