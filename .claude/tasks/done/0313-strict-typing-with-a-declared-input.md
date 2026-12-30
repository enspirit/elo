# 0313 Strict typing with a declared input

First step of the two compile options of 2.0 (`--input-type` and
`--trust-input`), which both rest on the type checker.

## Problems

Of 86 formulas over a declared input, `--strict` refused 19 good ones and
accepted 10 that fail or answer an undeclared null. Of 9,780 random programs it
accepted 6,338, of which 1,454 fail on a valid input.

## Changes, in strict mode

1. A function is checked at each call, with the types of the arguments, and
   once per combination of types. `Work` bounds the total.
2. `if` and `|` keep the types of every branch.
3. `fetch`, `patch` and `merge` keep fields.
4. A result that can be null says so.
5. Comparisons, `&&`, `||` and list elements are checked.
6. A null test is followed through `!`, `&&` and `||` (in `--typecheck` too).
   A shadowed name no longer inherits what was tested of the outer one.
7. What stays unknown is reported.

Not done: `typeOf(x) == 'Int'` does not narrow, and neither does a `filter` on
a field of its elements.

## Red first

`strict-typing.integration.test.ts`: 74 of its first 106 assertions were red.
It also runs what it accepts, with and without the types found.
Random programs, after: 3,947 accepted, none fails, none answers another type.
