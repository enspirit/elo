# 0306 A whole number is one a float holds, on Ruby and Python

## Decision

Bernard, 2026-12-30, on a card: "Refuse past 1,024 bits" to "Refuse whole
numbers a float cannot hold, on Ruby and Python?".

## Problem

Ruby and Python have no end to a whole number; JavaScript computes in
floats. `^` was held to `maxStringLength` bits (1,000,000) and `*` to the
same since 0303. Past what a float holds, Python raises its own
`OverflowError` when a whole number meets a float: `(10 ^ 400) + 0.5`,
`- 0.5`, `% 7.5`, `/ 3`, `sqrt(10 ^ 400)`, `Float(10 ^ 400)`,
`sum([10 ^ 400, 1.5])` (found by the helper audit). The security page says a
run answers a value or an Elo failure.

## Fix

`k_whole` / `kWhole`: a whole number of more than 1,024 bits, or past the
largest float, is an Elo failure of kind `schema`. It is called on what `^`,
`*`, `+` and `-` answer, on `Int` of a text (refused past 400 digits before
it is read), and by `k_num` / `kNum` on every operand, which is how a
number of the input is held to it.

The card named `^`, `*` and `Int(text)`. `+` and `-` are in as well: two
sums of numbers a float holds are past it, so without them the same
`OverflowError` was two additions away (seen red). The typed `+` and `-` on
two numbers therefore call `k_plus` / `k_minus` (`kPlus` / `kMinus`) on Ruby
and Python, unless both operands are numbers written in the program.

It is not a limit of the compile: what a float holds is not the host's to
raise. JavaScript is unchanged and answers `Infinity`.

## Red first

`test/acceptance/test-value-walk.js`: 17 red on Ruby and 17 on Python. On
Ruby they answered a value; on Python 11 of them were the host's own error.

## Changes behaviour

On Ruby and Python `2 ^ 2000` fails, where it computed exactly. A typed sum,
difference or product of two numbers is a helper call there.

## Not done

A whole number of the input that no operation reads is passed along as it
is. Inside the answer it is refused by `k_result` (0302).
