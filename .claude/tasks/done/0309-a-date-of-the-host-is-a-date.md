# 0309 A date of the host is a date

Bernard, on the last review: "Regarding dates, it's handy to pass already
existing Date or Luxon objects as input, and I'd like us to keep supporting
it even if not 100% data. Is that possible?"

## What was found

- Luxon on JavaScript, `Date` / `DateTime` / `Time` on Ruby and a `datetime`
  without a zone on Python work. A Python `date` was fixed in 0308.
- A JavaScript `Date` was of kind Tuple: `year(_.d)` refused, `String(_.d)`
  answered `{}`. Main ordered two of them right by coercion and added them
  wrong.
- An instant with an offset or a zone answered the hour of its own zone on
  the three targets, where `Datetime('…+02:00')` is that instant in UTC, and
  on Python comparing one with a date of the program raised `TypeError`.

## Fix

One place per target reads what the host hands in as the value of Elo it is,
where the kind of an operand is already checked:

- JavaScript. Bernard, on being told a native `Date` could be read at every
  operand: "The correct way to use it in input data is to have them coerced
  to Luxon by an input schema (via --input-type after compilation modes, or
  explicitely). For this we need to make sure our Datetime(...) selector
  supports Date and Luxon objects as input." So `kHost` reads a `Date` in
  `pDate`, `pDatetime`, `kDate` and `kDatetime` only, which is `Date(...)`,
  `Datetime(...)` and a field declared so. A `Date` is known by
  `Date.prototype.getTime.call`, which only a Date answers, so data cannot
  pass for one; one that is no instant is refused. A `Date` no selector read
  is a Tuple as before. `kUtc`, asked of every operand (`kArg`, `kAdd`,
  `kSub`, the four comparisons, `kEq`, `kKey`, `kString`), reads a Luxon
  DateTime with an offset as `toUTC()`. `Date` joins the globals a
  JavaScript helper may reach.
- Ruby: `k_num` answers `getutc` / `new_offset(0)` of a Time or DateTime with
  an offset; `k_string` and `p_datetime` read through it.
- Python: `kNum` answers the naive UTC datetime of an aware one.

## Red first

`test-host-values.js`: 5 red on JavaScript (a Date in a selector or a schema,
a Luxon value with an offset), 3 on Ruby, 4 on Python (one a
host `TypeError`).
