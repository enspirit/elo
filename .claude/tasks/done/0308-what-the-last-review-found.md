# 0308 What the last review of the branch found

An independent review read the branch at 915f173 before the merge and sent
its findings, with two patches.

## Problems

1. The website did not build: raw braces in a `pre` of `reference.astro`.
   CI does not build the website, so the deploy on main would have failed.
2. `sortBy(xs, .price)` no longer compiled. It is documented, main sorts by
   the path on JavaScript and Ruby, and 0273 refused it as "not a function of
   the program" although a path calls nothing. The emitters still had the
   branch for it.
3. Python: `Float(_.h)` and a field declared Float, on a whole number no
   float holds, raised the host's `OverflowError`. Ruby answered `Infinity`.
4. Python: a `datetime.date` from the host, which is what a driver gives for
   a date column, was of kind Unknown since the operands are checked.
5. Ruby: `hour(Datetime(_.d))` on a `Date` from the host raised
   `NoMethodError` (found while writing the test of 4).
6. JavaScript: `kKey`, the key `unique` files a value under, wrote every
   string in full. 700 references to a string of 1,000,000 characters asked
   for a string V8 cannot make: `RangeError`.
7. Documentation: "the last three" limits are five; the changelog gave two
   values for `maxImportDepth`, said `Price` is the column `price` (the
   parser refuses it), and did not list `String` of a midnight Datetime.

## Fix

1. The braces are written as entities (the reviewer's patch).
2. `isSortPath` in `src/known.ts`: a path written in place as the second
   operand of `sortBy` is not asked to be a function, in the transform and in
   the checker (the reviewer's patch). A name bound to a path is still
   refused, and so is a path handed to `map`.
3. `kFloat` / `pFloat` and `k_to_float` / `k_float` read a number through
   `kNum` / `k_whole`.
4. `kNum` answers the `datetime` of a `date`, and `kTypeOf` says DateTime;
   `kParseDate`, `kParseDatetime`, `pDate`, `pDatetime` and the keys of
   `kSortBy` read through `kNum`.
5. `k_datetime` answers `to_datetime` of a plain `Date`.
6. The key of a string of more than 64 characters is its length and its two
   ends of 32. Equal values still have one key, and `kEq` tells the others
   apart as it did. The keys of a record are keyed the same way.

## Red first

`sortBy-path.elo`: the 3 assertions refused at compile time on JavaScript,
Ruby, Python (and SQL, which has no `sortBy`).
`test-host-values.js`: 1 red on JavaScript (RangeError), 3 on Ruby
(Infinity, NoMethodError, and one that was my harness), 6 on Python.
