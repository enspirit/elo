# 0265 — Replay the reports against the constructors

## Why

"By construction" is a claim. The proof asked for is: take every report we
paid for, put the vulnerable line back, and see what the new compilers say.
`sql-replay.unit.test.ts` did it for SQL (task 0261). This does it for
JavaScript, Ruby and Python.

## What

`test/unit/emission-replay.unit.test.ts`, on `test/support/replay.ts` (the
type-checking of a snippet, shared with the SQL replay).

| target | replayed | not stopped by constructors |
|---|---|---|
| JavaScript | 14 | 8 |
| Ruby | 15 | 5 |
| Python | 10 | 3 |

Every replayed line fails to build as it was written. Rewritten with the
constructors by a careless author, 6 are refused by TypeScript again (a name
that is in no list: a member, an index, `**`, a kind of guard) and refused at
run time if forced; the others build and come out refused or harmless with
hostile operands.

The reports not stopped are named in the test with what closes each. They are
of three kinds: inside a prelude helper (hand-written, enumerated by
`helper-region.unit.test.ts`); a listed operator or property on a value whose
kind was not checked (`*`, `length`, an ordering: the operand table of 0258 and
the matrix); and a listed method with the wrong meaning (`concat`). Four more
kinds of report are about the compiler itself and are listed apart.

## What the replay found

Red first, three assertions (`js-code` 1, `ruby-code` 2):

* **A regex literal.** `matchFields` wrote the pattern between slashes on
  JavaScript and Ruby and escaped `/`. A `/` after a backslash was then an
  escaped backslash and a bare slash, and on Ruby `#{…}` interpolated. Neither
  was reachable: `src/extract.ts` escapes backslashes and `#` before. But that
  is safety at a distance, in a constructor. The pattern is now a string
  literal on every target (`s.match("…")`), written by the one string writer.
* **A Ruby block.** `methodWithBlock` wrote `&block` and left it to the
  binding to wrap the block in `k_proc`, which is the fix of the code
  execution reported in 1.3.0. The constructor writes `&k_proc(block)` itself.

Expected outputs: the `extract` lines of JavaScript and Ruby change from
`.match(/…/)` to `.match("…")`. Nothing else.
