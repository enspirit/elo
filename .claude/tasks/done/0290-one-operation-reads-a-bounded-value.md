# One operation reads a bounded number of values

## The problem

"Known and not fixed": `String()`, `==` and `deepMerge` on nested shared
values, and `unique` on a long list, are single calls a sandbox has to stop.

`let a1 = [a0, a0], a2 = [a1, a1], ...` is thirty lines and, walked as the tree
it stands for, a billion values. JavaScript, Ruby and Python hold it as thirty
lists, and every helper that walks a value to its leaves reads the billion:
`kEq`, `kString`, `kDeepMerge`, `contains` on a list, and (found while writing
the tests) the check of a value against a type, `pArray` and `pSchema`, which
builds the tree as well. `unique` compared every element with every one before
it, inline on JavaScript and Python.

## Red first

`test/acceptance/test-value-walk.js`, 5 seconds per case: 22 red before any
change. JavaScript 6 (String, ==, == on records, !=, deepMerge, contains),
Ruby 6 the same, Python 8 (the same, and `unique` of 40,000 numbers and of
6,000 lists). The type check was measured apart before its fix: 20 levels took
0.5 s on JavaScript, 3.4 s on Ruby, 2.2 s on Python, doubling per level.

## The fix

* A new limit, `maxValueSize` (1,000,000): the values one operation reads.
  `kWalk` / `k_walk` counts, a walking helper takes the count as its last
  operand and hands it down, and the walk fails past the limit with a message
  that names it. In `kEq`, `kString`, `kDeepMerge`, `kContains`, `pSchema`,
  `pArray`, and through `pUnion` and `pSubtype`.
* `unique` is a helper on the three targets. It looks a value up by a key
  (`kKey` / `k_key`) that equal values share, and compares with `kEq` only
  what shares it. Equality is still `kEq`'s: a fixture holds `unique(l)` equal
  to its definition with `reduce` and `contains` on a list of every kind.
* `uniqueOf` is gone from `js-code.ts` and `python-code.ts`; `kUnique` is a
  name the Python gate allows.

Unit 3,436, integration 5,678, acceptance in three modes.

## What it does not do

SQL holds a value written out, so building the same value there costs what it
is. The result of a program can still be a shared value that the host writes
out. Both belong to the task on what one operation may build.
