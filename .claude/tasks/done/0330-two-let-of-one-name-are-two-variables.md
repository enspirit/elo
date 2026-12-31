# 0330 Two `let` of one name are two variables

## Problem

Found by the audit of what could run code before 2.0. Ruby and Python have no
scope for a `let`: it assigns in the function around it. A `let` was given a name
of its own only when it shadowed one in scope, so two `let x` side by side were one
variable, and a function written under the first read the second.

- `let f = (let x = fn(n ~> 0) in fn(n ~> if n <= 1 then 1 else n * x(n - 1))) in
  let g = (let x = f in 0) in f(20)` answered 20!: a function called itself.
- `let f = (let x = 7 in fn(y ~> x % 2)) in let g = (let x = '%5d|' in x) in f(0)`
  answered `'    2|'`: `x` was proven to be an Int, and `%` was written bare.

JavaScript and SQL have a scope for a `let`, and were right.

## Done

- `localName` gives every local (a `let`, a type definition, the variable of a type
  constraint) a name used nowhere else in the program. It was the rule for type
  definitions already, for this reason.
- `reference/sibling-lets.elo`: of 18 assertions, 17 were red on Ruby and 16 on
  Python. The one red on Ruby alone is a `let` inside a function: a Ruby lambda
  assigns to the local around it, so two calls of one function shared a variable.
- `transform.unit.test.ts` held that siblings share a name. It now holds that no two
  locals do.
- Read again for the same assumption: `functions.ts` looks names up by scope and
  `held.ts` by the emitted name, and both were right about the program. What was
  wrong is that the emission did not have the scopes they read. A parameter may keep
  a name used elsewhere: it has a scope of its own on every target.
