








(lambda _: kAssert(0.1 + 0.2 != 0.3))(None)
(lambda _: kAssert(0.1 + 0.2 == 0.30000000000000004))(None)
(lambda _: kAssert(0.1 * 3 == 0.30000000000000004))(None)
(lambda _: kAssert(1.1 * 1.1 == 1.2100000000000002))(None)
(lambda _: kAssert(0.7 + 0.1 == 0.7999999999999999))(None)
(lambda _: kAssert(2.5 / 0.1 == 25))(None)

(lambda _: kAssert(0.30000000000000004 % 0.1 == 2.7755575615628914e-17))(None)
(lambda _: kAssert(1000000.1 % 0.7 == 0.40000000004015823))(None)
(lambda _: kAssert(-7.5 % 2 == 0.5))(None)
(lambda _: kAssert(kMod(7.5, -2) == -0.5))(None)
(lambda _: kAssert(10.0 % 3 == 1.0))(None)
(lambda _: kAssert(-1e-20 % 1 == 1.0))(None)
(lambda _: kAssert(kMod(-1e-20, -1) == -1e-20))(None)
(lambda _: kAssert(7 % 2.5 == 2.0))(None)
(lambda _: kAssert(-7 % 2.5 == 0.5))(None)
(lambda _: kAssert(kMod(7, -2.5) == -0.5))(None)
(lambda _: kAssert(-7 % 3 == 2))(None)
