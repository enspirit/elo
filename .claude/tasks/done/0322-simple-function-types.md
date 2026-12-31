# Simple function types

0273 closed recursion through data by refusing to call anything a function
receives. Bernard, on reviewing 2.0-rc1: "I'm confortable with most of them,
except maybe no user-written higher-order functions. Can we fix the recursion
bug without constraining the language so much?", then, of the options, "Go
for A": simple function types.

## The rule

A function that calls its operand takes a function of some type. To be given
itself it would have to be of that type, which would hold itself, and no type
does. Every program that has a simple type terminates. `src/functions.ts`
infers them, with nothing to write; what is not a function, or a record that
holds one, is `Any`, which is never called. A `let` name is typed afresh at
each use, so `twice(twice)` has a type. It replaces `src/known.ts`.

## What compiles again, or for the first time

`fn(xs, g ~> map(xs, g))` and `fn(v, o ~> o.format(v))` did in 1.3.0, and
2.0-rc1 refused them. `fn(g ~> g(1))` never did since 1.0.2. A function in a
list, or in the input, is still not called.

## The cost

A type says that a program ends, and not when: `twice(twice)(twice)(twice)(f)`
is 65,536 calls, and one more `(twice)` overflowed the stack of the three hosts.
`maxRunDepth` counts the functions running, in `kApply` and `kRun`. The
inference of such types is exponential on chosen programs, so it is counted
work (`Work`, `spend`) and refused past the limit.

## Seen red

Of the 20 lines of `reference/higher-order-functions`, 19 did not compile on
any target before the change, and the other failed on Python only (below). The unit tests of `function-types` came with
it. About 400,000 random programs were evaluated without the rule: 13,425
looped and all were refused, 18,442 were accepted and none looped, and every
program the former rule accepted was accepted.

Found on the way: `assertFails(f)` on Python never called `f`.

## The review

A separate review of the first version found three holes, each a mistake in the
inference and none in the rule: what a choice between records asks was put off
past the copy of a `let` type; a choice that failed answered `Any` and forgot
half of what it had asked; and a walk of a type was counted after it was done.
A fourth was found while fixing them, a parameter made `Any` where a function
was wanted of it. They are `function-types-review.unit.test.ts`, seen red
(the run died out of memory). The random programs above had found none of them.
A second review, of the fixed version, broke it again through a rule added to
keep a choice between records lazy at the top level. So nothing is lazy any
more: every type is made when its node is read, and a field that the program
reads nowhere is `Any`, which is why that is cheap. It also found that a
function which reaches the answer through `Any` was handed to the host without
a look: it is refused when it runs. `function-types-random.unit.test.ts` runs
30,000 random programs against two independent readings, and fails on the first
version; about a million were tried by hand.
