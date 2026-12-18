# sqrt and PI

Curves, rotations, distances between points and the geometry of generated
images and plans need a square root and π. `2 ^ 0.5` works but reads poorly
and is not specified to be correctly rounded.

## Decided

- `sqrt` and `PI` only. IEEE 754 requires a correctly rounded square root, and
  V8, CPython, Ruby and PostgreSQL's double `SQRT` all provide it, so the
  result is the same double everywhere. `sin`, `cos`, `exp`, `log` and `atan2`
  are not: engines and C libraries differ in the last bits, and whether Elo
  defines its own or documents the difference is a separate decision.
- `PI` is the Float literal 3.141592653589793, produced by the parser: every
  target reads those digits as the same double (SQL included, where a Float
  literal is a double), so it needs no binding.
- `sqrt` of a negative number is refused on every target. JavaScript's
  `Math.sqrt` answers NaN, so JavaScript goes through `kSqrt` on every path;
  Python's dynamic path checks the operand, as `math.sqrt` takes True as 1;
  SQL casts to double precision, since `SQRT(numeric)` rounds to numeric
  precision.

## Done

Red first: `sqrt.elo` failed to compile on every target (unknown function
sqrt, unknown uppercase identifier PI). Acceptance green on all four targets in
the plain, optimize and dynamic modes.
