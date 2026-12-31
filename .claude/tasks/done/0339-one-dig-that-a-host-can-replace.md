# 0339 One dig, that a host can replace

## Problem

Klaro Cards gives a program instances of a decorator class. `_.price` reads them,
because they hold own properties, but no page said what a field read does in each
target, and a host in a trustworthy situation (its own programs over its classes or
ORM records) had no way to open more.

## Decision

Inspired by Ruby's `dig`: a field read is one function, `dig(value, name)`.

- The default one per target is safe and unchanged: an own property of a record in
  JavaScript, a key of a Hash in Ruby, of a dict in Python. It is written as code on
  the page, and exported as `dig` in JavaScript.
- The option `dig` chooses another. `attributes` is ready-made, written by the
  compiler: what an object holds or inherits and no function in JavaScript, what
  answers `dig` or `has_attribute?` in Ruby, a public attribute that is not
  callable in Python. `given` is the one of the host, handed with each call in a
  context, the second operand of the program (`f(input, { dig })`), where
  `$.timezone` of 0315 can join it. `compile()` takes the function itself.
- A dig is asked for every field read (dot, a step of a path, a field a schema
  names), never for an index, never about null, and never for what takes a
  whole record.

Tried first and dropped: a list of fields on the class (`eloFields`), fields opened
by the input type, and a `trustProgram` flag. Three mechanisms where one function
says it, in the language of the host. Then a free name the host defines (`eloDig`,
`elo_dig`): dropped for the context, so that nothing is defined outside the compiler.

## Done

- `kDig` / `k_dig`, `kAttributes`, `kGiven`, and the dig through `kMember`, `kFetch*`, `pSchema` and the
  Ruby member read.
- `web/src/pages/host-objects.astro` is the contract, and
  `test/acceptance/test-host-objects.js` runs its code and tables, the ready-made dig against its code as shown.
