(lambda _: kAssertFails(lambda : kData("NaN")))(None)
(lambda _: kAssertFails(lambda : kData("[Infinity]")))(None)
(lambda _: kAssertFails(lambda : kData("{\"a\": -Infinity}")))(None)
