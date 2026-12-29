# A decimal from the host computes as the Float it is, on Ruby too

## The problem

"Known and not fixed", worded as "Python computes host decimals as floats".
That is the rule since 0279, and JavaScript has no other number: `_.d * 3`
with d = 0.1 is 0.30000000000000004. The target that broke it was Ruby, which
computed with the BigDecimal and answered 0.3, so that `_.d * 3 == 0.3` was
true on Ruby and false on JavaScript and Python. The matrix compares numbers
to nine digits and did not see it.

## Red first

`test/acceptance/test-host-decimals.js`: 27 expressions on a decimal 0.1 and
0.7, each answer compared with JavaScript's on the float to the last digit.
Ruby 19 red, Python 0.

## The fix

`k_add`, `k_sub` and `k_mul` take the float of a decimal first (`k_num`), as
`k_div`, `k_mod`, `k_pow` and every Python helper did.

## Not changed

A decimal that is only passed along (`_.d | 0`, `min`, `fetch`, `patch`) is
answered as the host gave it, on Ruby and on Python. Exact decimals as a type
of Elo would be a feature, and one JavaScript cannot hold.
