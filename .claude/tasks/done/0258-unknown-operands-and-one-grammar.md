# 0258 — Unknown operands, one grammar per selector, and the tests that enumerate

## The request

"Analyze the recent security fixes between 1.2.5 and 1.3.0 and 1/ identify
similar security weaknesses and 2/ find the actual root causes and fix them. We
can't keep receiving and paying bounties for variations."

0257 took the first root cause (compile cost). This is the second, and the
variations found on the way.

## The root cause

Every runtime report since 1.0 was an operand whose type the compiler did not
know, handed to an operator of the target, which has more meanings than Elo
does. Each fix added a guard to one function on one target. Nothing said which
functions had one.

## What changed

* `src/operands.ts` derives the kinds each operand may be from the signatures
  in `src/typedefs.ts`. The emitter wraps every `any` operand in `kArg` /
  `k_arg`; helpers that take two operands together check them and are listed.
  Helper dependencies are read from the helpers' source instead of three
  hand-kept tables.
* Comparison, equality, arithmetic, min/max/sum/avg/sort, join, contains,
  replace, slice and the selectors go through strict helpers on JavaScript,
  Ruby and Python, with the same failure (`schema`).
* One grammar per selector on four targets, in the SQL prelude too.
* SQL: free names are quoted column names; `endsWith` no longer uses LIKE.
* The checker and the transform agree that a conditional or an alternative
  with branches of different kinds is of unknown type, and that `avg` is.

## Red first

* `reference/unknown-operands.elo` (137 lines) on 1.3.0: 63 red on JavaScript,
  25 on Ruby, 25 on Python. Green now, typed and dynamic.
* `reference/selector-grammar.elo` on 1.3.0: 4 red on SQL, 0 elsewhere.
* `sql-refusals.elo` on 1.3.0: 29 of 35 not refused.
* Failure structure: 20 red across the three targets for the eight new cases.
* Matrix: 110 of 123 calls fail on 1.3.0.
* Nesting (compile cost): `patch` and `last` red on SQL on 1.3.0.

## Left open, on purpose

* A condition that is not a Bool follows the target's own truth ('' and [] are
  false on Python, true on Ruby). Listed in `OPEN` in `matrix/compare.js`.
  Settling it is a breaking language decision.
* `--optimize` trusts a declared input type (documented on the security page).
* A function stored in data and applied to its own record recurses until the
  host's stack overflows.
* The text of a duration differs (`P1W2D` / `P9D`, `PT36H` / `P1DT12H`).
* Division by zero and string ordering (code units or code points) differ.
