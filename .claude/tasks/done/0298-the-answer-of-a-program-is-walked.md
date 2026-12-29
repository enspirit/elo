# 0298 The answer of a program is walked before its host has it

## Problem

`maxValueSize` (0290) bounds what one operation reads when it walks a value.
Nothing read the value the program answers. `let a0 = [1, 1], a1 = [a0, a0],
... in a23` is 400 characters, runs in 12 ms, and its host writes 67 MB of
JSON; at 30 names it is 4 GB. The names of one `let` are not nested, so the
nesting limits of 0293 do not see it.

## Fix

`emitProgram` (`src/compilers/_emit.ts`) wraps the expression of a program in
`kResult` / `k_result` on JavaScript, Ruby and Python. The helper walks the
answer without recursion, calls `kWalk` per value, and gives the answer back.
It is left out when the answer is proven (built by Elo) of a kind that holds
no other value. SQL holds a value as the tree it is, so it has no helper.

## Red first

`test/acceptance/test-value-walk.js`: 18 red before, 6 per target on
JavaScript, Ruby and Python. Unit: three cases in `limits.unit.test.ts`.

## Blast radius

14 expected fixture files (a fixture line is an `assert`, which is a Bool);
21 shape assertions in the three compiler unit tests, whose answer is of
unknown kind.

## Not done

How deep a value goes is not bounded when the code runs: the walk here does
not recurse, the host's writer may.
