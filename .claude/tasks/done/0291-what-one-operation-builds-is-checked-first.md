# What one operation builds is checked before it is built

## The problem

`maxStringLength` bounded a repeat, a pad, `replaceAll`, `join` and `patch`,
and nothing else that builds. `+` on two strings or two lists, `concat`, one
`replace`, `flat` and `String` of a list or a record built whatever their
operands made: with `--limit maxStringLength=1000`, `let a = 'x' * 1000 in
length(a + a)` answered 2000, and thirty lines of `a = a + a` are a gigabyte.

## Red first

`test/acceptance/test-runtime-limits.js`, eight new cases with the limit
lowered to 50. Red before: JavaScript 8, Ruby 8, Python 8 (the two on the
untyped path included), SQL 6 (SQL has no lambda, so no untyped case).

## The fix

* `kCat` / `k_cat`: two strings or two lists as one, the sum of the lengths
  checked first. The typed `+`, `concat`, and the string and list cases of
  `kAdd` / `k_add` all call it.
* `kFlat` / `k_flat`, and the check in `kReplace` / `k_replace` and in
  `kString` / `k_string` before the parts are joined.
* SQL: `elo_cat`, `elo_concat`, `elo_cat_list` in the prelude, the check in
  `elo_replace`, and `elo_string` builds with `elo_cat`. `CONCAT` leaves the
  list of functions SQL may write.
* `bounded-primitives.unit.test.ts` enumerates `add`, `concat` and `flat`:
  every signature names its helper or says why one value needs none.

## What it does not do

`merge` and `deepMerge` answer no more fields than their operands hold, and
`map`, `filter`, `sort`, `reverse`, `split` no more elements: none grows what
it is given. A list or a record written in place of shared parts is small on
JavaScript, Ruby and Python and is read under `maxValueSize`; on SQL it is
built whole, which a total budget for a run would bound and this does not.
