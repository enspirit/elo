# 0332 A plan as long as the query

An audit found that 89 characters of Elo made PostgreSQL use 9 GB. That needs a
hostile program, which SQL is not for. Looking for the same with a program that
is trusted found one: the plan also holds the data. Nine names, each tested and
used by the next (`a1 = if startsWith(a0, 'x') then upper(a0) else a0`), on a
text of 0.9 MB killed the server; eight took 12 GB, and six 1.5 GB.

PostgreSQL writes a one-row subquery back into the query around it, once per
use of its columns. `let`, `typeOf`, `union`, `intersection`, `sum` with a start
and `extract` name their operand in one, so names built on one another doubled
at each step, with a copy of the input in each. An `OFFSET 0` at its end stops
PostgreSQL from doing that. The eight names now take 38 MB, and twenty 48 MB.

Red first: the 7 shapes of `test-sql-plan.js`, which measures the plan and not
the memory, so that seeing it red does not take the server down.

Not covered: `last(x)` and the few forms that write their operand two or three
times in the text. Nested, they stay under `maxOutputLength`.
