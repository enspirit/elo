# A node is read a bounded number of times

A complexity analysis of the branch, asked by Bernard of another thread,
found seven shapes. Two exponential ones came with this branch.

## Exponential

    (let v = 1 in {a: (let v = 1 in {a: 1}).a}).a     SQL, 0257
    (c | fail((c | fail('m'))))                       SQL, 0279
    T1 = {a: T0, b: T0}  T2 = {a: T1, b: T1} ...      a module, since 1.3.0

441, 243 and 516 characters for four seconds. One cause: a node walked again
when its text is known. `emitOnce` reused a text only under the same scope
object, and each walk of a `let` makes a new one; `raise` of 0279 emitted the
message of `fail` a second time; `expandTypeRefs` copied a definition at each
mention.

The text of every node is now kept for the whole compile, in `emit` itself
(the patch of the analysis thread, applied as it was). No expected file
changes, which is the evidence that a node has one text: 0 of 1,300 files.
An imported type is expanded once per module, in the order of the prelude,
and refused past 10,000 types written out, at the import, by name.

## Quadratic

* `if` between two objects that hold functions: `knownOnBoth` compared every
  field at each `if`. A pair is compared once (`SHARED`), reading the smaller.
* Reads of a field a declared type does not have: each diagnostic listed the
  fields again. Listed once per type, and a check keeps a thousand
  diagnostics of one code: `refuseMissingSignature` reads the first.
* Many names imported from one module: the list of exports was read per name.
* A type larger than a million characters was numbered again at each
  comparison, the table being let go at each use past that size. It is let go
  between two compiles.

Measured with the script of the analysis: 1.5 s to 0.09 s, 829 MB to 84 MB,
0.8 s to 0.05 s, over 45 s to 1.9 s.

## The rule, counted

`Work` (`src/work.ts`): the checker, the transform and the emission count
their visits and the distinct nodes visited, and refuse past 16 per node
(plus 1,000). The whole corpus stays under 1.5. With the memo switched off in
the built file, the three SQL shapes at depth 24 are refused in 11, 33 and
24 ms. `asRaised` made a new node at each asking, which the count could not
see as the same: it is kept per node.

## `fail` on SQL, again

The last review: `x | fail('m')` wrote `x` twice, 297 characters for 1.9 MB
of SQL; and `fail` in a `let` in a branch did not compile. `x | fail(m)` is
`elo_or_fail(x, m)`, a prelude function of `anycompatible`, so `x` is written
once and the answer has its type. A branch that fails through a `let`, or on
both sides of an `if`, is written as the condition too (`asRaised`).

## Seen red

`walk-once.unit.test.ts`: 4 of 4 before the patch, then 1 for the doubled
`x`. "Fail probes" of `test-sql.sh`: 3 of the 6 new ones.
