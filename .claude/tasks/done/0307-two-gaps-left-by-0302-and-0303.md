# 0307 Two gaps left by 0302 and 0303

Found by the independent analysis when it ran its attacks again on 32f0c75.

## Problems

1. 0303 left `*` by a number written in the program as the bare operator.
   A function given to `reduce` multiplies as often as its list is long:
   `reduce(split('a' * 50000, ''), 1, fn(a, x ~> Int(a) * 9007199254740991))`
   ran 6.4 s on Ruby and 4.9 s on Python.
2. 0302 counted the strings of the answer and not the digits of its whole
   numbers. On Ruby `let s = 3 ^ 600000, a = [s, s, ...] in a` answered in
   0.02 s and the host's `to_json` took 6 s for ten references.

## Fix

1. The product of two numbers goes through `k_times` / `kTimes` on Ruby and
   Python unless both operands are numbers written in the program.
2. `k_result` / `kResult` refuse a whole number of more than 1,024 bits
   inside the answer and count the digits of the others with the characters.

## Red first

`test-runtime-limits.js`: 1 red on Ruby and 1 on Python for the product.
`test-value-walk.js`: the large whole number in the answer was written out
by Ruby (572,549 characters) and refused by Python's own `json`.

0306 then made a whole number one a float holds everywhere on these two
targets, which is the general rule these two cases were instances of.
