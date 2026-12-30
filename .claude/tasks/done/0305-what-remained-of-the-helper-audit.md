## Problem to solve

The audit of the prelude helpers left wrong answers, host errors and two slow
operations that no task had taken. They were run again on a2bde7a, with a pass
for code execution over every helper.

## What was found

* No helper runs a value as code or reaches the host. Every function was run on
  55 hostile values in each operand (1.7 million calls on the three targets),
  with the hosts watched: no evaluation, no process, no file, no change to a
  prototype.
* One value was called that nobody wrote a call for: on JavaScript, `fetch`
  made a text of a segment that is a record, which called its `toString`. The
  name it answered went through the same guard, so it read nothing it should
  not. A segment is now a name or an index.
* Open from the audit: a Duration taken as a Float on Ruby, record keys that
  `String` did not quote, dates past the calendar, `round(x, 400)`, `padStart`
  on SQL, `sum` of lists, ten large indexes in one path.

## What was done

* `kFinite` and `kOnCalendar`, on the three targets, typed or not.
* What the Ruby and Python helpers may reach is a list the build checks
  (`gate-helpers.rb`, `gate-helpers.py`), and the globals of the JavaScript
  ones too (`helper-region.unit.test.ts`).

## Not done

* On Python a whole number past the floats still raises OverflowError in a
  mixed operation: `(10 ^ 400) + 0.5`. The bound on whole numbers is another
  task; at what a float can hold, these go away.
* PostgreSQL keeps its own calendar: a date past the year 9999 is not refused.
