# One rule for a condition

The last entry the independent review of PR 41 left open, and the last of
`OPEN` in the matrix: "Conditions that are not Bool still follow each target's
own rule. An empty text is false on Python and true on Ruby."

Bernard first chose to fail on any condition that is not a Bool, then: "I
changed my mind, maybe forcing all conditions on Bool is too much of a backward
compatibility breakage", and chose **one rule for all targets: null and false
are false, everything else is true**. (The strict version was built and
measured first: no existing fixture or documented example relied on a non-Bool
condition. Kept out of the branch.)

## The root cause

`if c`, `a && b`, `!a`, `assert(c)` and `guard c` were written with the
target's own operator on a value of unknown type, so "true" meant what the
target means: JavaScript calls `0`, `''` and `NaN` false, Python `0`, `''`,
`[]` and `{}`, Ruby only `nil` and `false`. `&&` and `||` also answered one of
their operands, chosen by that same rule.

## The fix

The walk hands the target a Bool. `emitCondition` (`_emit.ts`) emits the
condition of `if`, of a guard and of a type constraint; the operands of the
functions in `CONDITIONS` (`and`, `or`, `not`, the first of `assert`) go the
same way. Each is wrapped in the truth helper — `kTruthy` on JavaScript and
Python, `k_truthy` on Ruby — unless it is a Bool by how it was built (a
literal, the answer of a function that answers one). The rule is Ruby's, so
Ruby's answers do not change for `if`; they do for `&&` and `||`, which answer
a Bool everywhere now and are typed so.

SQL names no helper: PostgreSQL refuses a condition that is not a boolean.

The message of `assert(c, m)` is held to a text when the assertion fails, on
the three (Python read it before, the matrix showed).

The checker still reports a condition *written* as something else than a Bool
(`if 1 then …`, `!42`): that is a mistake more often than a test.

## Seen red

`reference/condition-truth.elo`, 32 assertions: before the change 16 failed
on JavaScript, 6 on Ruby (all on `&&` / `||` answering an operand) and 19 on
Python. `OPEN` in `matrix/compare.js` held 7 entries and is empty: the matrix
runs every value through each of these forms and the three targets agree.

## Found on the way, not fixed here

Division and modulo by zero: `1 / 0` is Infinity on JavaScript and Ruby and a
ZeroDivisionError of the host on Python; `1 % 0` raises the host's error on
Ruby and Python. The matrix has no 0 among its values. Next task.
