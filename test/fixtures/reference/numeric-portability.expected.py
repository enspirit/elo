












(lambda _: kAssert(-987654321 % 2147483647 == 1159829326))(None)
(lambda _: kAssert(-9007199254740991 % 2147483647 == 2143289344))(None)
(lambda _: kAssert(9007199254740991 % 46341 == 7438))(None)


(lambda _: kAssert(2147483646 * 40503 % 2147483647 == 2147443144))(None)
(lambda _: kAssert(kPlus(46339 * 46340, 2147483646) % 2147483647 == 2147349259))(None)


(lambda _: kAssert(math.floor(kFinite(9007199254740991 / 2147483647)) == 4194304))(None)
(lambda _: kAssert(math.floor(kFinite(-0.5)) == -1))(None)


(lambda _: kAssert(kPow(2, 0.5) == 1.4142135623730951))(None)
(lambda _: kAssert(kPow(12345.678, 0.5) == 111.11110655555547))(None)
