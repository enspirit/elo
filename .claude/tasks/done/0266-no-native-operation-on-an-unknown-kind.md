# 0266 — No native operation on a value of unknown kind

## Why

The replay of 0265 left one large kind of report that constructors did not
stop: a listed operator, method or property applied to a value whose kind was
not checked. `*` repeats a string on Ruby and Python, `<` counts a missing
field as 0 on JavaScript, `.length` answers for a library object. Task 0258
closed the known ones with a table of operand kinds and `kArg`; whether a
binding used it stayed a matter of each binding, checked by the matrix.

The plan was one table saying, per function, native or helper. Measuring
first showed a smaller thing does more.

## What

* `Code` carries a mark: the kind of this value is not known. The walk
  (`_emit.ts`) sets it on an operand typed `any` that `kArg` does not wrap.
  Parentheses keep it; a helper call does not, since its result is the
  helper's.
* The kit gives each target `proven(code, what)`, which refuses a marked
  operand. The JavaScript, Ruby and Python constructors read with it every
  operand the target's own semantics apply to: both sides of an operator, the
  receiver and arguments of a method, the receiver of a property or an index,
  the arguments of a native function, a spread, a slice, a range.
* The operators and methods that mean the same on any value are short lists
  in each file: `===`, `!==`, `&&`, `||`, `??`; `&&`, `||`, `nil?`; `and`, `or`.
* SQL has no mark: PostgreSQL types every expression before it runs it.

## Measure

11,130 compiles (every fixture line, three targets, typed and forced-dynamic):
no binding applied a native operation to an unchecked operand. One false
alarm: the initial value of `reduce`, which is handed to the function as it
is. It has its own shape now (`reduceOf`).

So nothing was open. What changes is who keeps it closed.

## Tests

`unknown-kind.unit.test.ts`:

* red first, one per target (3 red, then green): a binding that writes `*` on
  the operands of `fn(x, y ~> x * y)` compiled; it is now refused, and the
  same operator on typed operands is still written;
* every constructor is handed a marked operand in every position, and the
  positions that accept it are compared with a list per target that is edited
  on purpose.

## What it does not cover

A declared `--input-type` is typed, so not marked: it is a promise about the
input, and what an emission may do on it is the matter of task 0253. And the
prelude helpers, which are hand-written.
