(lambda _: kAssert(kEq((lambda a: [x for sub in a for x in (sub if isinstance(sub, list) else [sub])])([[1, 2], [3, 4]]), [1, 2, 3, 4])))(None)
(lambda _: kAssert(kEq((lambda a: [x for sub in a for x in (sub if isinstance(sub, list) else [sub])])([[1], [2], [3]]), [1, 2, 3])))(None)
(lambda _: kAssert(kEq((lambda a: [x for sub in a for x in (sub if isinstance(sub, list) else [sub])])([[], [1, 2]]), [1, 2])))(None)
(lambda _: kAssert(kEq((lambda a: [x for sub in a for x in (sub if isinstance(sub, list) else [sub])])([]), [])))(None)





(lambda _: kAssert(kEq((lambda a: [x for sub in a for x in (sub if isinstance(sub, list) else [sub])])([[1], [2, 3]]), [1, 2, 3])))(None)
(lambda _: kAssert(kEq((lambda a: [x for sub in a for x in (sub if isinstance(sub, list) else [sub])])([[1, 2, 3], [4]]), [1, 2, 3, 4])))(None)
(lambda _: kAssert(kEq((lambda a: [x for sub in a for x in (sub if isinstance(sub, list) else [sub])])([[1, 2], []]), [1, 2])))(None)
(lambda _: kAssert(kEq((lambda a: [x for sub in a for x in (sub if isinstance(sub, list) else [sub])])([[], []]), [])))(None)
(lambda _: kAssert(kEq((lambda a: [x for sub in a for x in (sub if isinstance(sub, list) else [sub])])([[1, 2]]), [1, 2])))(None)


(lambda _: kAssert(kEq((lambda a: [x for sub in a for x in (sub if isinstance(sub, list) else [sub])])([["a"], ["b", "c"]]), ["a", "b", "c"])))(None)
(lambda _: kAssert(kEq((lambda a: [x for sub in a for x in (sub if isinstance(sub, list) else [sub])])([1, 2]), [1, 2])))(None)
(lambda _: kAssert(kEq((lambda a: [x for sub in a for x in (sub if isinstance(sub, list) else [sub])])((v_x := [[1], [2]], v_x)[-1]), [1, 2])))(None)
