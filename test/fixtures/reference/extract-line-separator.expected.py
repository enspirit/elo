(lambda _: kAssert(kEq(kMember((lambda s: (lambda _m: {"x": _m.group(1)} if _m else {"x": None})(re.search('a (.*)$', s) if isinstance(s, str) else None))("a b"), "x"), "b")))(None)
(lambda _: kAssert(kEq(kMember((lambda s: (lambda _m: {"y": _m.group(1)} if _m else {"y": None})(re.search('c (.*)$', s) if isinstance(s, str) else None))("c d"), "y"), "d")))(None)
(lambda _: kAssert((kMember((lambda s: (lambda _m: {"x": _m.group(1)} if _m else {"x": None})(re.search('a (.*)$', s) if isinstance(s, str) else None))("nomatch"), "x") is None)))(None)
