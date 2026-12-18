# Portable 32-bit integer operations

A seeded generator (terrain noise, a procedural map, a daily seed) has to give
the same numbers wherever it runs. Elo has no bitwise operators, so a portable
hash can only be built on `%`, and the floored modulo it needs is the slowest
operation in such a hash. Bricks, which generates grids in Elo and needs games
to reproduce them in the browser, measured a modulo-based hash at about six
times the cost of a 32-bit multiply-and-xor one, even in plain JavaScript.

## Decided

- Functions, not operators: `u32`, `xor32`, `and32`, `or32`, `shl32`, `shr32`,
  `mul32`. No new syntax, and the width is in the name.
- Unsigned: every operand is taken modulo 2^32 (floored, so -1 is 4294967295)
  and every result is in [0, 2^32). Shift counts are taken modulo 32, as
  JavaScript does.
- Int only. A Float, String or Bool is refused at compile time when typed and
  by the helper when dynamic.
- JavaScript, Ruby and Python call prelude helpers on every path, typed
  included: a bare `^`/`&` on a runtime value reaches host semantics (JS
  coercion, Ruby and Python booleans) that a declared type only promises
  against. SQL is inline on `bigint`, `numeric` for the product (2^64 does not
  fit a `bigint`), and registers Int only: an unknown operand reaches the same
  form through the arity fallback, as `%` does.

## Done

Red first: `bits32.elo` failed to compile on every target (unknown function
u32). Acceptance green on all four targets in the plain, optimize and dynamic
modes; a planted wrong expectation fails on all four. Both grammar-gate
allowlists gain the seven helpers, on purpose.
