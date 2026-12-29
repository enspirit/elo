# Only a function of the program is called

Left open by the independent review of PR 41 (0272): recursion through a
function stored in data. Bernard: "We need to fix all security holes, certainly
the recursion. Still in PR41", then chose "Refuse when compiling" over a guard
at run time.

## The hole

Elo refused `fn(x ~> x(x))` since 1.0: a variable that is not a function cannot
be called. Two doors were left, both on purpose:

    let o = {f: fn(x ~> x.f(x))} in o.f(o)         # a function stored in data
    let w = fn(g ~> map([g], g)) in w(w)           # handed to a function that calls
    let l = [fn(x ~> first(x)(x))] in first(l)(l)  # the answer of a function

Each overflowed the stack on JavaScript, Ruby and Python, and with a `map`
over a list at each level it is unbounded time before that.

## The root cause

"Is this value a function" was asked of a type, and the type of what a
function receives is `any`. The rule that keeps Elo terminating is not about
types: a function cannot reach itself, a name is not in scope in its own
value, so recursion needs a function to *receive* itself and call what it
received.

## The fix

`src/known.ts`: what the program itself shows a value to be. A lambda is a
function; a name bound to one is one; a field of an object written in the
program is what was written; what a known function answers is what its body
is; an `if` is known when both sides are. Recorded one step per node as the
transform builds it (no walk). The transform refuses

* a callee that is not a known function, in every form (`apply`, `f(x)`);
* an operand that a standard function calls and that is not one
  (`calledOperands`, derived from the `fn` positions of `typedefs.ts`; `fetch`
  and `patch` take a path there, which is a list and is walked);
* a known function given a number of operands it does not take (`GIVEN` for
  the standard functions). Every callee being known, this closes the arity
  divergence the matrix counted as open (56 combinations): `ARITY` is removed.

The checker reports the same, from the same module, which
`typecheck-differential` holds it to.

## What stops compiling

`fn(g ~> g(1))` already did. Now also `x.f(1)` on a parameter or the input,
`fn(g ~> map(xs, g))`, `first(l)(1)`, a path called as a function,
`assertFails(expr)` without a lambda, and any call with the wrong number of
operands. Imports, `o.f(x)` on an object of the program, `mk(1)(2)` and
`map(xs, o.f)` are unchanged.

## Seen red

15 of the new unit tests failed before the change (13 doors, the enumeration of
every called operand of the standard library, and a parameter shadowing a
bound function). The three programs above overflowed on the three targets.
The arity programs were run by hand before the change: JavaScript answered,
Ruby raised ArgumentError and Python TypeError on 9 of 10; the unit tests for
them were written with the fix.

## Tests that changed

* `security/datapath-callable`: its three lines handed `map` and `reduce` a
  value read from a list; they no longer compile. Failure cases
  `apply-non-function`, `datapath-block-refused` and `datapath-map-refused`
  removed for the same reason. The run-time refusals they asserted are still
  emitted and are replayed in `emission-replay.unit.test.ts`.
* `stdlib/data/patch`: three `assertFails(patch(…))` take a lambda.
* Matrix: an operand that is called is written in place as a lambda.
