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

## Not done

- The context parameter (`$.timezone`).
- Writing a date out as an instant of the program's timezone.
- An offset in a literal: `D2024-07-01T12:30:00+02:00` is 10:30 on JavaScript
  and 12:30 on the others, whatever the timezone.
- SQL: a `timestamptz` column that nothing coerced is read in the timezone of
  the session, and so is one of a field declared `Date`.
- Ruby: a `DateTime` of the host at +00:00 is a calendar date, since that is how
  Elo writes its own. A `Time` is always an instant.

## Red first

`test/acceptance/test-timezone.js`, on a machine in UTC: 20 of 39 programs red on
JavaScript, 23 on Ruby, 20 on Python; on SQL only 19 of 23 programs answered,
and not all as expected.
