




(lambda _: kAssert(--1 == 1))(None)
(lambda _: kAssert(--1 == 1))(None)
(lambda _: kAssert((v_x := 5, --v_x)[-1] == 5))(None)
(lambda _: kAssert((v_x := 5, --v_x)[-1] == 5))(None)
(lambda _: kAssert((v_x := 5, (v_x))[-1] == 5))(None)
(lambda _: kAssert(True or --5 > 0))(None)
