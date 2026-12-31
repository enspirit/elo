# A list may hold functions

Testing the 22 formulas of ofi.dev on 2.0-rc1, one no longer compiled:
`contacts.problems` keeps its rules in a list of records, each with the
function that checks it, and calls `rule.holds(...)` in a `filter`. 1.3.0
accepted it. Bernard: "If we can make it safe, yes I'm in favor of that. We can
definitely restrict to list of functions of same signature if that helps."

## The rule

A list is a third thing that holds functions, after a function and a record
(0322). All its elements have one type, which is what holds of each of them, as
for the branches of an `if`. The library functions that call one with an
element (`map`, `filter`, `any`, `all`, `find`, `sortBy`, `reduce`) give it with
that type, and `map`, `filter`, `sortBy` and `find` keep it in what they
answer. Everything else still answers `Any`: `first(fs)(1)`, `fs + gs`, the
accumulator of a `reduce`. A type that would hold itself stays no type, through
a list as through a record, so `let w = fn(g ~> map([g], g)) in w(w)` is refused.

## Seen red

The 8 new lines of `reference/higher-order-functions` did not compile on
JavaScript, Ruby and Python. SQL has no functions. The random programs of
`function-types-random` now have lists, in the inference and in the two readings
it is held against; a million of them were tried by hand with other seeds.
None that was accepted looped or called a function of the host.

## What is refused now and was not

A parameter that is both mapped over and called, `fn(x ~> map(x, x))`, and
`fn(g ~> map([g], g))` where it is written and no longer where it is used. Both
were met only in random programs.
