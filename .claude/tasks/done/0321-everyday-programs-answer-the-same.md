# 0321 Everyday programs answer the same on the four targets

Found by the out of the box security review (random typed programs run on the
targets), then by comparing about 280 everyday expressions on the four targets.
Each has a fixture seen red first, on the targets named here.

* An interval that ends before it starts is refused (JavaScript answered an
  invalid object that failed later, Ruby and Python accepted it; SQL refused).
  One that ends where it starts keeps its bounds (red on SQL), and one built
  from a record compiles to SQL.
* `-P1M` compiles (refused on all), and a negated duration keeps its months
  (red on JavaScript when the type is not known).
* Characters are code points in every string function (red on JavaScript).
* A long path given to `patch` is refused by `maxValueDepth` and not by the
  host's stack (JavaScript, Ruby, Python).
* `Data('NaN')` is not JSON (red on Python).
* `String` of a date before the year 1000 (red on Python), and of any date or
  duration on SQL, which had never been tested there.
* On SQL, `x == null` was `x = NULL`: never true. `x != 'a'` was null for a
  null `x`, so the row was dropped, and `!(x == 'a')` too.
* `String(10 / 2)` is `'5'`, and not `'5.0'` (red on Ruby and Python).
* On SQL: `slice` with a bound below zero, `substring` with a count below zero,
  `join` of Bools and of nulls, `replaceAll` of an empty text, `round(1.005, 2)`.

What still differs is listed on the reference page.
