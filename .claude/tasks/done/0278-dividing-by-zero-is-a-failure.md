# Dividing by zero is a failure

Found while writing the fixture of 0277, not reported by anyone: `1 / 0`.

## The hole

    1 / 0     JavaScript Infinity   Ruby Infinity             Python ZeroDivisionError
    1 % 0     JavaScript NaN        Ruby ZeroDivisionError    Python ZeroDivisionError
    0 ^ -1    JavaScript Infinity   Ruby ZeroDivisionError    Python ZeroDivisionError
    P1D / 0   JavaScript "Invalid unit value Infinity", an error of Luxon

A host error from ordinary Elo source, which the security page says cannot
happen, and three answers for one program. With typed operands and with
unknown ones alike.

## Why nothing saw it

The matrix hands every function every *kind* of value, and its integers were
1, -1 and 2. Zero is a kind of its own to a division. `0` is now among the
values of both pools; the matrix went from 147,476 to 174,412 combinations and
found exactly these three functions.

## The fix

`kDiv`, `kMod`, `kPow` and their Ruby and Python namesakes raise an Elo
failure of kind `schema`, "division by zero". The typed bindings of `/` and
`%` wrote the bare operator; they call the helper too, unless the divisor is a
number written in the program and not zero (`isNonZeroNumber` in `ir.ts`), so
`x / 2` stays a bare division. PostgreSQL raises its own error already, which
`sql-refusals.elo` now asserts.

Bernard was asked whether a failure is the answer (card of 2026-12-29); the
commit is not pushed before he says.

## Seen red

Matrix with zero in it, before the fix: 18 calls failed (`div/2`, `mod/2`,
`pow/2`, their written-operand and declared-operand variants), on Python for
all three, on Ruby for `%` and `^`, on JavaScript for a duration. Fixture
`reference/division-by-zero.elo`: 14 assertions of failure, and 9 of the
answers that must not change.
