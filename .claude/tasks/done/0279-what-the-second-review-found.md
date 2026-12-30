# What the second review found

The independent review read the branch again at 0278 and found five things.
Each was reproduced before it was touched.

## A decimal from the host is a Float

A database driver hands the host a `Decimal` (Python) or a `BigDecimal` (Ruby)
for a numeric column. On Python `kTypeOf` called it Unknown, so since the
operand checks of 0262 `_.price * 2`, `Float(_.price)` and `String(_.price)`
failed, and `_.price == 9.5` answered false without a word. 1.3.0 wrote the
bare operator and answered. On Ruby `Float()` and `sqrt` refused it and
`(-1) ^ _.price` raised `Math::DomainError`, a host error.

The matrix hands each call the values Elo can write, and a decimal is not one.
The Python and Ruby runners now run every combination that holds a float a
second time with the decimal in its place, and ask for the answer the float
gets. Red before: 374 calls on Python, 6 on Ruby.

`kNum` / `k_num` is the float of a decimal; `kArg` / `k_arg` and the helpers
that check their operands together call it. Python computes with the float:
`Decimal * float` is Python's own TypeError. Ruby's BigDecimal computes with
anything, and is left as it is outside `^`, `sqrt` and `Float()`.

## SQL: a declared input bound as a row

`--optimize --input-type '{price: Float}'` wrote `$1->>'price'`, which is an
operator of jsonb. The declaration says what the fields are, not how the host
binds `$1`: CLAUDE.md says so of the undeclared path, and the declared one did
not use it. Read from `to_jsonb($1)`. "Declared-input probes" in
`test-sql.sh`, each on a row and on a jsonb: 4 of 8 red before.

## SQL: `fail` in a branch

`elo_fail` is VOID. `CASE WHEN c THEN 'a' ELSE elo_fail('no') END` is VOID
when the other branch is a string constant, and answered an empty value where
`'a'` was due; next to a number, and in COALESCE, it did not compile. A
branch that is `fail(...)` is now written as a condition, `WHEN
elo_raise(msg) THEN NULL`, and the CASE has the type of its other branch.
`elo_raise` answers BOOLEAN and is VOLATILE, so the planner does not run it
for a branch not taken; `elo_fail` keeps its signature, which `CREATE OR
REPLACE` could not change on a host. "Fail probes" in `test-sql.sh`: 9 of 9
red before. `fail` deeper than a branch (the body of a `let` in a branch) is
still `elo_fail`, and is VOID there.

## Python: `flat` of a `let`

A `let` is an assignment expression, which Python refuses in the iterable of
a comprehension. `flattened` takes the list as an argument, as `uniqueOf`
did. One assertion in `stdlib/list/transform/flat.elo`, red on Python only.

## Changelog

An entry of 0262 said `&&` and `||` answer one of their operands; 0277 made
them answer a Bool. The older entry is removed.
