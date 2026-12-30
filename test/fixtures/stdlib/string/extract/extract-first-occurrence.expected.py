
(lambda _: kAssert(kEq(kMember((lambda _m: {"name": _m[0]} if _m is not None else {"name": None})(kExtract("Name: A\nB", ["Name: ", ""])), "name"), "A\nB")))(None)
(lambda _: kAssert(kEq(kMember((lambda _m: {"k": _m[0], "v": _m[1]} if _m is not None else {"k": None, "v": None})(kExtract("a\nb: c", ["", ": ", ""])), "k"), "a\nb")))(None)
(lambda _: kAssert(kEq(kMember((lambda _m: {"k": _m[0], "v": _m[1]} if _m is not None else {"k": None, "v": None})(kExtract("a\nb: c", ["", ": ", ""])), "v"), "c")))(None)
(lambda _: kAssert(kEq(kMember((lambda _m: {"a": _m[0], "b": _m[1]} if _m is not None else {"a": None, "b": None})(kExtract("x=1;y=2;z", ["", ";", ""])), "b"), "y=2;z")))(None)
(lambda _: kAssert(kEq(kMember((lambda _m: {"a": _m[0], "b": _m[1]} if _m is not None else {"a": None, "b": None})(kExtract("x=1;y=2;z", ["", ";", ";"])), "b"), "y=2")))(None)
(lambda _: kAssert(kEq(kMember((lambda _m: {"x": _m[0]} if _m is not None else {"x": None})(kExtract("pre [a] [b]", ["[", "]"])), "x"), "a")))(None)
(lambda _: kAssert(kEq(kMember((lambda _m: {"v": _m[0]} if _m is not None else {"v": None})(kExtract("k: ", ["k: ", ""])), "v"), "")))(None)
(lambda _: kAssert((kMember((lambda _m: {"v": _m[0]} if _m is not None else {"v": None})(kExtract("k:", ["k: ", ""])), "v") is None)))(None)
(lambda _: kAssert((kMember((lambda _m: {"a": _m[0], "b": _m[1], "c": _m[2]} if _m is not None else {"a": None, "b": None, "c": None})(kExtract("a;b", ["", ";", ";", ""])), "a") is None)))(None)

(lambda _: kAssert((kMember((lambda _m: {"a": _m[0], "b": _m[1], "c": _m[2], "d": _m[3], "e": _m[4], "f": _m[5], "g": _m[6], "h": _m[7]} if _m is not None else {"a": None, "b": None, "c": None, "d": None, "e": None, "f": None, "g": None, "h": None})(kExtract(kStrMul("a", 200), ["", "a", "a", "a", "a", "a", "a", "a", "q"])), "a") is None)))(None)
(lambda _: kAssert(kEq(kMember((lambda _m: {"a": _m[0], "b": _m[1], "c": _m[2], "d": _m[3], "e": _m[4], "f": _m[5], "g": _m[6], "h": _m[7]} if _m is not None else {"a": None, "b": None, "c": None, "d": None, "e": None, "f": None, "g": None, "h": None})(kExtract(kCat(kStrMul("a", 200), "\nz"), ["", "a", "a", "a", "a", "a", "a", "a", ""])), "h"), kCat(kStrMul("a", 193), "\nz"))))(None)
