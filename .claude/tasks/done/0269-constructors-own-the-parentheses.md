# 0269 — The constructors own the parentheses

## Why

An independent attack round on the branch found two programs that mean
something else on some targets:

    isNull(true || false)   Python `(True or False is None)`, SQL `TRUE OR FALSE IS NULL`
    7 % (2 * 3)             Ruby and Python `7 % 2 * 3`, SQL `7 % CAST(2 AS bigint) * 3`

JavaScript was right on both. A target that disagrees with the three others is
the finding: the emissions had diverged.

The cause is one. A constructor wrote its operands as it received them, and
whether an operand needed parentheses was decided by whoever called it: a
`needsParens` flag here, an `emitWithParens` there, and nothing where nobody
thought of it. The constructors made it impossible to write code Elo does not
know; they did not make it impossible to write the *wrong tree*.

## What

A piece of code knows how tightly it binds. `Code` carries a `level`
(`src/compilers/code.ts`), an atom by default. A constructor gives its result
the level of the form it writes, and reads each operand with `at(code, min)` or
`provenAt(code, what, min)`, which add the parentheses when the operand binds
more loosely than the position takes. The table of levels is in each target's
code file, next to its list of operators, and follows the target's own
grammar: a comparison chains in Python and does not associate in Ruby or
PostgreSQL, `??` does not mix with `||` in JavaScript, a method binds tighter
than `!` in Ruby while a negative number is one token.

So the parentheses of an operand are no longer something an emitter can forget.

## Red first

`test/fixtures/reference/operand-grouping.elo` (typed, four targets) and
`operand-grouping-dynamic.elo` (the same through lambda parameters). Against
the constructors as they were: red on Ruby, Python and SQL, green on
JavaScript, typed and dynamic alike.

## Enumerated, not sampled

A fixture asserts the pairs someone thought of. `test/acceptance/test-grouping.sh`
writes every operator and unary form of each target inside every other, on each
side, over seven sets of leaves, once with the constructors and once fully
parenthesised, and has the target itself say whether the two answer the same:
20,622 trees on the four targets. It runs from `test-all.sh`.

It found a third wrong case on its first run, in the code written for this
task: Ruby `(!x).nil?` came out as `!x.nil?`. With the parentheses removed
from `at`, it is red on the four targets (1,065, 592, 961 and 1,649 trees).

## What changes in the emitted code

1 Python, 2 Ruby and 15 SQL expected files, all of them parentheses added
around an operand that is itself an operation: `(x IS NULL) = TRUE`,
`d + (P1M + P1M)`, `(-7)::double precision`, `(not False) == True`. No
JavaScript file changes.

`dispatch-coverage`: the new dynamic fixture reaches Python `or:any,any`, which
leaves the list of unreached signatures.
