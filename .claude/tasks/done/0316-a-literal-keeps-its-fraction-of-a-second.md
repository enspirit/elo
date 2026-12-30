# 0316 A literal keeps its fraction of a second

## Problem

`D2024-07-01T12:30:15.250` compiled on Python to `_elo_dt(…, 15.25)`, and
`datetime` takes no float: a `TypeError` of the host. On SQL the emitter cut the
literal at the dot, so it was equal to `D2024-07-01T12:30:15`, silently. No
fixture had such a literal. JavaScript and Ruby were right.

## Fix

Python is given whole microseconds, cut to the millisecond as `Datetime(...)`
cuts a text. SQL keeps the literal as it is written.

## Red first

`stdlib/datetime/fractional-seconds.elo`, 10 assertions: 9 red on Python, typed
and dynamic, 5 on SQL, none on JavaScript and Ruby. Two more, with the types not
known, in `reference/dynamic-temporal-dispatch.elo`.
