# Compiling costs what the program is long

The security page says compilation always finishes. The fixes for it each
closed one shape. What they shared: a construct paid for everything declared
around it, because each walk copied the enclosing scope, scanned the declared
fields, or renumbered a type at every use.

## Decided

- One `Scope` (`src/scope.ts`) for every walk. It holds its own names and asks
  its parent, so opening one costs nothing and a read costs the nesting, which
  the depth guard bounds. Nothing copies an environment any more, and a test
  scans `src/` for it.
- Field lookups are indexed, type identities are shared between comparisons,
  and a union is flat. A union of more than 256 distinct members is unknown.
- A node's children are counted against the output limit before they are joined,
  and an operand an emitter writes twice is walked once.
- The SQL `let` is written without recursion: its bindings are not nested nodes,
  so no depth guard counts them.

## Done

Red first, in `compile-cost.unit.test.ts`, which multiplies declarations by
uses instead of testing one construct at a time.
