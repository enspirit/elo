# 0287 — The work inside a node is counted

## Prompt

> We need to fix all security holes, certainly the recursion. Still in PR41

The second complexity analysis of PR 41 (at 2511f81) found no exponential
compile left, and four causes of quadratic or very expensive work that the
`Work` budget of 0282 does not see, because the work happens inside one visit
of a node. It came with a draft fix without tests, and with smaller points.

## What was done

* Draft fix applied and reviewed: `fieldOf` on a union is kept per union and
  field (`unionFields`), `join` answers the same object for the same union,
  an optional attribute's `T|Null` is made once, `sharedBy` returns the
  smaller record when every field of it is shared, `describeType` stops at
  its budget (50 names, keys cut at 60 characters), a type a module wrote out
  is marked and not copied by its importer.
* Added to it: `join` drops a type given twice before it flattens, and keeps
  the join of a pair. With the draft alone a list of n reads of one field was
  still n times the members, and an `if` between two unions twice their width
  at each use.
* `spend` in `src/work.ts`: a step per item of a loop the program sizes
  (`join`, `fieldOf` on a union, `sharedBy`, `describeType`, the copy of a
  type). `Work.visit` refuses a stage whose steps pass
  `STEP_ALLOWANCE + STEPS_PER_VISIT × maxWorkPerNode × distinct nodes`.
* `maxTypeSize` applies to every type definition of a program, in the
  transform: a value is checked against each member of a union in turn, so a
  type that names the one before it in two members cost 2^levels when the
  compiled code ran, on a small value. What a value costs to check is the
  type written out, which is what the limit counts.
* `inputType` handed as an AST is validated as a type within `maxAstValues`.

## Red first

* `walk-once.unit.test.ts`, "The work inside a node": 4 of 4 shapes red with
  the counting and without the fixes (2 refused by the new budget, 2 over the
  proportion); with the draft fix alone 2 still red (377 and 1,252 steps per
  use); the re-export test red with the mark removed (1,638,438 copies).
* `limits.unit.test.ts`: the type of the program red on JavaScript, Ruby and
  Python (one transform); the shared `inputType` red.

## Not done

* The parser reads the body of a `let` once per level (at most about 50
  times under `maxDepth`): a constant factor, and a source is now at most
  100,000 characters by default.
* `eloc --lines` compiles the header again for each line: a test convention.
* 233 characters compile to millions of characters of SQL: `maxOutputLength`
  is now 1,000,000 by default.
