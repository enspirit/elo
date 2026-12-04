(lambda _: kAssert(kEq((lambda s: (lambda _m: {"x": _m.group(1)} if _m else {"x": None})(re.search('a (.*)$', s) if isinstance(s, str) else None))("a b").get("x"), "b")))(None)
(lambda _: kAssert(kEq((lambda s: (lambda _m: {"y": _m.group(1)} if _m else {"y": None})(re.search('c (.*)$', s) if isinstance(s, str) else None))("c d").get("y"), "d")))(None)
(lambda _: kAssert(((lambda s: (lambda _m: {"x": _m.group(1)} if _m else {"x": None})(re.search('a (.*)$', s) if isinstance(s, str) else None))("nomatch").get("x") is None)))(None)
