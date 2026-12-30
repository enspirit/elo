## Problem to solve

An audit of the prelude helpers found three ways for a short program, or for
data, to get past the sandbox a host is told to use.

* `contains`, `indexOf`, `split`, `replace` and `replaceAll` cost text times
  pattern on a chosen pattern, inside one call of the host.
  `worker.terminate()` and `statement_timeout` act between operations, not
  inside one: a PostgreSQL backend under a timeout of one second was cancelled
  after 22, a JavaScript worker went away after 44.
* On SQL, `replaceAll` and `join` had no size limit: 900 MB from a short program.
* `Float` read its text with `\d+\.?\d*`, which tries every way to split a run
  of digits: 100 KB took 12 seconds on JavaScript and Python.

## What was done

* One bound on a search, `MAX_SEARCH_COST`, a hundred times
  `ELO_MAX_STRING_LENGTH`, checked by `kSearch` / `k_search` / `elo_search`
  before every search, typed or not, on the four targets. `extract` checks each
  of its separators on JavaScript, Ruby and Python; on SQL it is a regular
  expression, which PostgreSQL does interrupt.
* The native searches left the lists of what an emission may contain (the code
  files, the grammar gates), so a bare one cannot come back.
* `elo_replace_all` and `elo_join` compute the size before they build it.
* The number grammar is `\d+(\.\d*)?|\.\d+`: one way to read a text.
* Found on the way: Ruby read `Float('1.e2')` as 1.

## Tests

`security/bounded-primitives` (refusals, typed and dynamic),
`security/text-search` (answers under the limit), `sql-refusals.elo`,
`bounded-primitives.unit.test.ts` (every path names its helper) and
`test-search-bound.js` (the worst inputs known inside the limits, in time).
