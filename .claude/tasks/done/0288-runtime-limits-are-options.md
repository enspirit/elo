# 0288 — The limits of the compiled code are options too

## Prompt

> Text search relies on limits, that must become a compiler option.
>
> Do you coordinator job and make sure PR41 is consistent

## What was there

After 0285 the limits of the compiler were one `limits` option. Two limits
were not: the string length (`ELO_MAX_STRING_LENGTH`, read from the
environment when the library loads) and the search cost that 0286 derived
from it (a hundred times). Both are met when the compiled code runs, and were
numbers written once into the helper tables of `src/runtime.ts` and into the
SQL prelude.

## What was done

* `maxStringLength` and `maxSearchCost` in `src/limits.ts`.
* `helpersFor(limits)` in `src/runtime.ts`: the three helper tables are
  functions of the two limits, made once per pair. `JS_HELPERS`,
  `RUBY_HELPERS` and `PY_HELPERS` are the tables of the defaults, and say
  which helpers exist. `sqlPreludeFor(limits)` likewise.
* JavaScript and Ruby embed the helpers of the compile's limits
  (`program(..., limits)`); `getPrelude(target, { limits })` makes the Python
  and SQL preludes with them, and `eloc --prelude-only --limit …`.
* The library reads no environment. `eloc` and `elo` read
  `ELO_MAX_STRING_LENGTH` as the starting value (`limitsFromEnvironment`),
  with the search cost a hundred times it as before; `--limit` wins.
* A refusal names the limit, where it named the variable. 106 expected files
  change, by that sentence only.

## Consistency pass over PR 41

* Every bound that can refuse a program or a call is a field of `Limits`.
  What stays a constant refuses nothing (see 0285), plus `WORK_ALLOWANCE`,
  `STEP_ALLOWANCE` and `STEPS_PER_VISIT`, which shape `maxWorkPerNode`.
* The changelog said three times to install the SQL prelude again, with
  three partial lists of new functions: once now, with the list taken from
  the difference with main.
* The security page, "Running Elo safely", the standard library page, the
  reference and the README name the options, not the variable.

## Checks

* `test/acceptance/test-runtime-limits.js`, in `test-all.sh`: five programs
  on the four targets, accepted by default and refused with the limit
  lowered, 40 checks; on SQL with the prelude of those limits, in a
  transaction rolled back. Before the change `--limit maxStringLength=50` is
  refused as not a limit.
* `limits.unit.test.ts`: the two limits on JavaScript, typed and dynamic, and
  written into Ruby's helpers and the Python and SQL preludes.

## The defaults

Lowered tenfold after the options were in, on the request for "very
conservative defaults": `maxStringLength` 10,000,000 to 1,000,000 and
`maxSearchCost` 1,000,000,000 to 100,000,000. The fixtures and the search
bound test written for the old values were recalibrated to sit just inside
the new ones.
