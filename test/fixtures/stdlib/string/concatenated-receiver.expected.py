








(lambda _: kAssert((kCat("ab", "cd")).startswith("abc") == True))(None)
(lambda _: kAssert((kCat("ab", "cd")).endswith("bcd") == True))(None)
(lambda _: kAssert(kContains(kCat("ab", "cd"), "bc") == True))(None)
(lambda _: kAssert(kEq(kIndexOf(kCat("ab", "cd"), "c"), 2)))(None)
(lambda _: kAssert(kCat(kCat("ab", "cd"), "e") == "abcde"))(None)
(lambda _: kAssert(kSubstring(kCat("ab", "cd"), 1, 2) == "bc"))(None)
(lambda _: kAssert((kCat("ab", "cd"))[1:3] == "bc"))(None)
(lambda _: kAssert(kReplace(kCat("ab", "cd"), "c", "Z") == "abZd"))(None)
(lambda _: kAssert(kReplaceAll(kCat("ab", "cdc"), "c", "Z") == "abZdZ"))(None)
(lambda _: kAssert(kPad(kCat("a", "b"), 4, "0", True) == "00ab"))(None)
(lambda _: kAssert(kPad(kCat("a", "b"), 4, "0", False) == "ab00"))(None)
(lambda _: kAssert(kEq(kSplit(kCat("a,", "b"), ","), ["a", "b"])))(None)
(lambda _: kAssert((kCat("ab", "cd"))[::-1] == "dcba"))(None)
(lambda _: kAssert((len(kCat("a", "b")) == 0) == False))(None)
(lambda _: kAssert((len((kCat(" ", " ")).strip()) == 0) == True))(None)
(lambda _: kAssert(len(kCat("ab", "cd")) == 4))(None)
(lambda _: kAssert((kCat("ab", "cd")).upper() == "ABCD"))(None)
