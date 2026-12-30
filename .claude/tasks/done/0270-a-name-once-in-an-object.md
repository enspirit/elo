# 0270 — A name once in an object

## Why

The independent attack round found a type that its value contradicts:

    {a: 1, a: 'ab'}.a * 4

The type of the read came from the first `a` (`Int`), its value from the last
(a string). The guard of 0266 refuses a native operator on an operand of
*unknown* kind; this one was known, and wrong. Ruby and Python then applied
their own `*` and `%` to a string: a repetition without Elo's bound, `sprintf`,
and a host exception from `floor`. Present in 1.3.0.

## Root

Not the emitter and not the guard: the object type. `declaredProperty`
answered "the first one wins, as it does for a reader of the list", and every
target keeps the last. Giving the pair an order, either one, leaves two places
that must agree. An object has each name once.

`objectOf` (`src/types.ts`), the one function that builds an object type,
refuses a name twice. The transform says so earlier, for a literal and for a
type schema, so that a program that never reads the key is refused as well.
It holds for an AST built by hand: the check is not in the parser.

## Two siblings, found by asking where else a type can be wrong

* `let T = {a: Int, a: String} in ({a: '12'} |> T).a * 4` — the same, through
  a type: validated as `Int`, then as `String`, typed `Int`. Ruby and Python
  answered `'12121212'`, JavaScript `48`. Closed by the same refusal.
* `let T = {a: Int, ...: Int} in ({a: 1} |> T).b * 4` — an attribute the type
  does not name, typed `Int` whether it is there or not. JavaScript answered
  `0`, Ruby and Python raised `NoMethodError` and `TypeError`. `propertyType`
  now answers `Int|Null`, as it does for an optional attribute. This one is a
  visible change: the checker reports `x.b + 1` on such a read.

Probed and found sound: `if` and `|` over objects of different shapes, lists
of mixed objects, `merge`, `patch`, `first`, `at`, shadowed bindings and types,
nullable and union attribute types, nested schemas.

## Red first

* `transform.unit.test.ts`, 13 assertions red: a literal with a key twice, from
  source and from the AST API, on the four targets; a type with an attribute
  twice on the three that have types; `objectOf` itself; the type of an
  undeclared read.
* `test/acceptance/failures/absent-extra-in-arithmetic`: red on the three
  targets (JavaScript reported no failure, Ruby and Python a failure without
  a kind), now `schema||` on the three.
* `test/fixtures/reference/typed-extras-may-be-absent.elo`.

A refused program has no acceptance fixture: there is nothing left to run.

## Not done here

The guard keys on "the type is unknown". Every hole of this family is a type
that is known and wrong, and the next one will be too. The direction that
closes the family rather than its members is for a bare operator to be written
only on a value whose kind is proven by how it was built, and never on what
the checker inferred. That is a decision about the language, raised with
Bernard.
