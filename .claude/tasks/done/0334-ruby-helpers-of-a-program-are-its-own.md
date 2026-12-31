# 0334 The Ruby helpers of a program are its own

Two audits of 2026-12-31 found it: a compiled program wrote `def k_bounded…`
inside its lambda, and Ruby defines a method on whoever runs a `def`.

## Problem

- The limits of a compile are written in the helpers, and the last program called
  defined them for all. A function answered by a program compiled with
  `maxStringLength=10` built longer texts once another program had run. On two
  threads, a program ran under the limits of the other.
- The helpers were private methods of `Object` at the top level, and public
  methods of the class whose instance ran the program. A method of the host of
  the same name was replaced.
- Inside a class method the program did not run: `NoMethodError`.

## Fix

`Object.new.instance_eval { def …; ->(_) { … } }`: the helpers are methods of one
object per program, defined once, when the host evaluates the code. A program
that needs no helper is the lambda alone, as before.

Calling a program is also faster, as it defines no method: 10,000 calls of
`_.x + 1` take 31 ms, where they took 83.

## Checked

- `test-ruby-host.js`, new: 4 of its 5 cases were red. JavaScript has its helpers in
  the function, and Python has one prelude per namespace, which is documented.
- The Ruby grammar gate accepts that one shape, with nothing but `def`s before the
  lambda, and still refuses `instance_eval` anywhere else.
- The fixtures change by that wrapper only.
