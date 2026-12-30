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
