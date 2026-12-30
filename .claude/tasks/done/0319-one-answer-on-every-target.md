# 0319 One answer on every target

The attack round of 0317 compared the targets on random programs, and these
differed without being an error. Red first in fixtures, on the targets named.

- Ruby, durations. A length is Elo's nominal one (365 and 30 days), written
  into the value of the `ActiveSupport::Duration` beside its parts
  (`k_nominal`), wherever one comes in: a literal with a month or a year, a
  text, a schema, the host. A quotient and a product by a fraction are seconds.
  Months shift a date first and at once (`k_shift`). `Date - Date` and
  `Datetime - Datetime` keep milliseconds.
- JavaScript, Ruby, Python: `kIso` / `k_iso` / `_elo_dur_to_iso` write a duration
  in one way. Years and months stay apart, because P12M and P1Y are not equal;
  each part has its own sign.
- Ruby and SQL: `String(null)` is `null`. Ruby: `String` of a path.
- SQL: `Date - Date` subtracts timestamps, because a date moved by hours is one.
- Ruby and Python: an empty string repeated past the size of a host integer.

## Left open

- A whole number no float holds is refused on Ruby and Python and is Infinity
  on JavaScript: that was decided on 29 December 2026.
- On SQL, `String` of a duration is PostgreSQL's text, and the length of a year in
  `inDays` is 365.25 days.
- `trim` and `isBlank` disagree on the character 0, a string is counted in UTF-16
  units on JavaScript, and `typeOf(3.0)` is Int there.
