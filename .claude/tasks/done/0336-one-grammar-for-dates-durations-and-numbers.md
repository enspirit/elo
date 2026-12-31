# 0336 One grammar for dates, durations and numbers

## Problem

A text that a selector, a schema or a literal reads was matched by a pattern
written once per target, and the patterns had drifted. A literal had none: its
text went to the parser of the target. `PT1H1H` was NaN, one hour, a failure and
two hours. `P1W2D` failed on Ruby. `24:00` was the next day on some. A number
between non-breaking spaces was read on some. `D1500-02-29` raised an error of
Ruby. A date literal built through the AST that held `now` read the clock of the
database session.

## Fix

- `src/grammars.ts` holds the patterns, one text for the four targets, in what
  their regular expressions have in common. The helpers and the SQL prelude are
  written from it.
- `assertTemporalLiteral` holds a literal to the same pattern and to the
  calendar, in the parser (with the place) and in the transform (for an AST).
- Ruby reads weeks beside another unit with Elo's own reader.

## What it refuses that some target took

`24:00`, a 60th second, an offset past 14 hours, more than 9 digits of a fraction
of a second, unusual spaces around a number, and `PT0.5H` as a literal, which the
selector already refused.

## Known

A duration longer than PostgreSQL can hold is refused there only.

## Checked

`test-one-grammar.js` asks 129 texts of every target, in two ways: 117 answers
were wrong (JavaScript 32, Ruby 18, Python 40, SQL 27). `temporal-literals.unit.test.ts`:
29 of 30 red with the check taken out. `weeks-in-a-duration.elo` was red on Ruby.

The security tests that compiled a hostile literal now assert that it is refused,
and ask the string writers of the targets about the same payloads. One
integration test still expected the field read of before 0335.
