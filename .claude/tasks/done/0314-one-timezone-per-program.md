# 0314 One timezone per program

## Problem

0309 read in UTC every date of the host that carries an offset, and `NOW` and
`TODAY` read the clock of the machine. A program written for Europe/Brussels got
10:30 for a value of 12:30+02:00, with no way to say otherwise.

## Requirements

- Date and Datetime are calendar dates, not instants.
- One timezone per program, for every comparison and all arithmetic.
- Given when compiling; eventually by a context parameter when running.
- Coercion (`Date`, `Datetime`, a schema) supposes that timezone when a value
  says none, and converts to it when a value says one.

## Design

- The option `timezone` of the compile functions, `--timezone` of `eloc` and
  `elo`: the name of a timezone, checked by `timezoneOf`. By default `local`, the one
  of the host when the program runs. The fixtures are compiled for `UTC`.
- It is an argument of the helpers that need it, never written in a helper nor
  in a prelude: a timezone known only at run time is another argument there.
- A date Elo made is not converted again. What marks it: the output calendar of
  a Luxon `DateTime` on JavaScript, a `Date` or a `DateTime` at offset 0 on
  Ruby, no `tzinfo` on Python, `timestamp` against `timestamptz` on SQL.
- A date of the host with an offset that nothing converted is refused on
  JavaScript, Ruby and Python. Converting it silently would hide that the input
  was never declared.

Taken from the branch `feat/context-parameter`, which predates 1.3.

## The five differences between the targets

- A literal says no timezone: `Z` and an offset are refused by the parser, and
  by the transform for an AST. JavaScript applied the offset, the others did not.
- SQL: a `timestamptz` that nothing coerced goes through `elo_calendar`, and a
  field declared `Date` through `elo_day`, in the timezone of the program.
- Ruby: the mark of a calendar date is the Gregorian calendar (`start`), so a
  `DateTime` of the host at +00:00 is converted by `Datetime(...)` like another instant.
- The answer: `kResult` gives each date as the instant it is in the timezone of
  the program. Elo's own data format keeps the calendar date (`calendarAnswer`).
  An hour the clocks skip is the one after.
- A program that is a function: its answers are read the same way (`kAnswers`).
  A function of the host is given back as it is.

## Found by the review

- SQL gives the sides of a choice and the elements of a list one type, and reads
  a `timestamp` next to a `timestamptz` in the timezone of the session. A column
  is now converted where it is passed on (`passedOn`), not the choice after.
  Seen with it: a `timestamp` or a `date` column was converted as well, since
  PostgreSQL prefers to make a `timestamptz` of it.
- `timezoneOf` took names only JavaScript knows (`BST`, `IST`), for which Ruby
  used the timezone of the machine. It takes the names of the IANA database
  (`src/timezones.ts`), and Ruby raises on one it does not know.
- An hour the clocks repeat was one of the two by target. It is the second one.
- Ruby raised on a range of the host with no end.

## Not done

- The context parameter (`$.timezone`): see `ideation/0315`.
- SQL: a Datetime of the answer that is in a computed list, or whose type nothing
  says, is a `timestamp` without a timezone.

## Red first

`test/acceptance/test-timezone.js`, on a machine in UTC: 20 of 39 programs red on
JavaScript, 23 on Ruby, 20 on Python; on SQL only 19 of 23 programs answered,
and not all as expected.

The five differences: on a machine in UTC 49 of 50 programs on Ruby; the 12
answers all red on JavaScript, Ruby and Python. Two more came out on Ruby with
the machine elsewhere: hours added to a Date, and `String` of a datetime. The SQL
ones were not seen red: the database was down when they were first run.
