# 0271 — A type is not a proof

## Why

Bernard, after the attack round: every hole of that family was a type that was
*known and wrong*, and the guard of 0266 only looks at types that are unknown.
Asked whether a bare native operation should only ever be written on a value
whose kind is proven by construction, he answered yes.

Where the compiler held a type it had not proved:

* a field of a record, typed from a model of the record (0270: a key twice, a
  type with an attribute twice, an absent extra);
* the input under `--input-type`, which nothing checks when the program runs;
* a lambda parameter, typed by the checker under `--optimize`;
* the result of applying a type or a function.

The second was documented as a known limit ("a promise, not a runtime check")
and was live: with `--optimize --input-type '{i: Int}'`, `_.i * 4` compiled to
a bare `*` on Ruby and Python, which repeats a string without Elo's bound.

## What

The type still chooses the implementation. What changes is that the walk no
longer takes it as proof (`builtProven`, `src/compilers/_emit.ts`):

* **proven**: a literal, a record or a list written in place, a lambda, the
  answer of a stdlib function whose result has a type (the matrix holds each
  to the type the table declares), a name bound to a proven value, and an
  `if`, `|`, `let`, `guard` or type definition whose answers are proven;
* **not proven**: a field read, an application, a name bound to either, the
  input, a lambda parameter.

A typed operand that is not proven is wrapped in `kArg` / `k_arg` with the
kinds of its type before the binding sees it. A value that keeps its type
passes; one that does not is a failure of kind `schema`. The innermost binding
of a name decides (`NameScope.proves`). Nothing recurses: a node is read off
its children, which the walk has emitted.

Ruby holds a Date and a Datetime in two classes, and its typed Datetime
functions call `hour` on the value: an operand held for a Datetime goes through
`k_held_datetime`, which refuses a Date. It is a new name in the Ruby gate's
list of allowed calls, on purpose: a prelude helper of the same family as
`k_arg`.

SQL is untouched: PostgreSQL types every expression before it runs it.

## Red first

The matrix (`test/acceptance/matrix/`) compiles each function again once per
signature, its operands being fields of an input declared with the types of
that signature (169 signatures), and hands it every combination of values,
most of which the declaration forbids. It asks for what the same call answers
with nothing declared, or one of Elo's failures: 136,644 combinations per
target.

Before the change: 75 of 123 functions failed. JavaScript 16,990 host errors
and 15,088 other answers, Ruby 29,146 and 2,136, Python 26,404 and 1,853.
After: none.

`proven-operands.unit.test.ts` pins where the line is, on the three targets.

## What changes

* 48 expected files (JavaScript, Ruby, Python): every changed line is an
  inserted `kArg(…, 'Kind')` and the helper it needs.
* Breaking, for a program whose input breaks its declaration only: a failure
  where there was a host error, another answer, or `null` (`at` with an index
  that is not an Int). Three security tests and five tests of `--optimize`
  that pinned the old shape say the new one.
* `--optimize` gains less than it did: a check per unproven operand instead of
  a dispatch per operation.

## Left open

Validating the input once on entry against its declared type would prove every
field of it at the door, and give back the bare operations. That is a feature
(the program then coerces and refuses its input), and a decision for Bernard.
