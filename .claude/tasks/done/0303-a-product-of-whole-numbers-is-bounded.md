# 0303 A product of two whole numbers is bounded on Ruby and Python

Found by the independent analysis of PR 41 at 2779731.

## Problem

`^` checks the size of its result (`maxStringLength` bits). `*` did not, and
a whole number has no end on Ruby and Python: `let a = 3 ^ 600000, b = a * a,
c = b * b, ...` doubles the number with each name. JavaScript computes in
floats and is not concerned.

## Fix

A helper `k_times` / `kTimes` refuses two whole numbers whose bit lengths
add up to more than `maxStringLength`, and multiplies. `k_mul` / `kMul` call
it for two numbers, and the typed binding of `*` on two numbers calls it too.

(First written with an exemption, removed after the analysis re-ran its
attacks: a product by a written number inside a function given to `reduce`
happens as often as the list is long, and ran for seconds.) The exemption
read: unless one operand is a number written in the program
(`isNumber`): the product is then that many bits longer, not twice as long.
A type does not prove the value, so Float operands go through the helper as
well.

`+` and `-` add one bit per operation and are left as they are.

## Red first

`test/acceptance/test-runtime-limits.js` and `test-value-walk.js`: 4 red on
Ruby and 4 on Python.
