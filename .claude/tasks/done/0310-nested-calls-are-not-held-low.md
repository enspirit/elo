# 0310 Nested calls are not held low

The last review found a pipe of 9 steps refused: each step of `|>` is a call
in an operand of a call, and `maxCallDepth` was 8.

Bernard: "Are nested calls really dangerous? If yes keep a conservative low
limit (e.g. 32 ?). If not put a much more permissive limit (e.g. 256). Pipe
is a nested call, that's syntactic sugar."

## Measured (by the review)

Every standard function nested in each of its value operands, on the four
targets: 4 ms or less per compile at 95 deep, 15 ms or less at 256 with
`maxDepth` raised. `patch` nested in its value operand on SQL took 1.3 s at
20 deep on main and takes 8 ms at 95 here. On SQL `mod`, `reverse`, `sort`,
`unique` and `flat` still double their text, and `maxOutputLength` refuses
them.

## Change

`maxCallDepth` is 256 by default. `maxDepth` (100) is met first unless a
host raises it, and is not raised: 256 deep is more parentheses than
Python reads.

## Red first

`limits.unit.test.ts`: a pipe of 24 steps was refused by default.
