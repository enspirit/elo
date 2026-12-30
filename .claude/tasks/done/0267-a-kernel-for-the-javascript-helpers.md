# 0267 — A kernel for the JavaScript helpers

## Why

The prelude helpers are hand-written target code, outside what the
constructors decide. Six of the security issues fixed since 1.0 were in a
JavaScript helper, and all six were the same thing: a read or a write by a key
taken from data, with a guard that was wrong or missing.

`helper-region.unit.test.ts` answered with a table: fourteen helpers, each
classified with the reason its access was safe. A reason is read by a
reviewer; the six issues were helpers whose reason was wrong. And the table
said itself that three helpers carried a private copy of the `defineProperty`
write that `pSet` was introduced for.

## What

A kernel of five helpers, each checked against its source:

* `kMember(o, k)` — a field: an own property of a record, or null;
* `pSet(o, k, v)` — a keyed write, `__proto__` stored as data;
* `kAt(a, i)` — an element of a real array at an integer in range, or null;
* `kFlagged`, `kInherits` — a luxon flag or method, by a name written in the
  caller's source.

The rule, for every other helper: no computed access unless the index is a
number written in the source or a loop counter, and no `defineProperty`.

Red first: 8 accesses in 5 helpers broke it (`kFetch`, `kFetchObject` twice,
`kPatch` three times, `kDeepMerge`, `kEq`), and three helpers their own
`defineProperty`. They now call the kernel.

## Proof that nothing else changed

The helpers are written into every emission that needs them, so 78 expected
JavaScript files change, in the text of those helpers only. Acceptance is
green in the three modes, and the matrix (every function on every kind of
value) answers the same.

## What this is not

It is not "by construction" in the sense of 0261 to 0266: nothing builds the
helpers, a test reads them. It is the same kind of rule as before, made
structural: from "say why your access is safe" to "you have none". The other
kinds of helper bug (a bound that is missing, a wrong answer) are still the
matter of `bounded-primitives.unit.test.ts` and of the matrix.

Ruby and Python have no such class: a Hash and a dict have no prototype
behind a key.
