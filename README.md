# What is Elo ?

[![CI](https://github.com/enspirit/elo/actions/workflows/ci.yml/badge.svg)](https://github.com/enspirit/elo/actions/workflows/ci.yml)

A simple, well-designed, portable and safe data expression language that
compiles to Ruby, JavaScript, Python and PostgreSQL.

**[Try Elo online](https://elo-lang.org/)** - Interactive playground and documentation

## Why ?

No-Code tools like Klaro Cards generally require an expression language for user
to manipulate data easily. This language must be :

- simple, because No-Code tools are used by non-tech people
- portable, because they are implemented in various frontend/backend/db technologies
- safe, because end-users writing code yield serious security issues
- well-designed, because there are too many ill-designed programming languages already

See also the Related work section below.

## A taste of Elo

```elo
Order = { customer: String, lines: [{ price: Float, qty: Int }], due: Date }

let order = _ |> Order,
    total = order.lines |> map(l ~> l.price * l.qty) |> sum
in { customer: upper(order.customer), total: total * 1.21, late: order.due < TODAY }
```

This program describes its input, reads it, and computes. It compiles to one
expression of JavaScript, Ruby or Python, with the same answer on each.

## The language

- **Values**: numbers `42` and `3.14`, booleans, strings `'hello'`, `null`, dates
  `D2024-01-15`, datetimes `D2024-01-15T10:30:00`, durations `P1D` and `PT1H30M`,
  lists `[1, 2, 3]`, tuples `{name: 'Alice', age: 30}` and data paths `.items.0.name`
- **Input**: `_` is the data given to the expression
- **Arithmetic operators**: `+`, `-`, `*`, `/`, `%`, `^`, also on dates and durations
- **Comparison and logical operators**: `<`, `>`, `<=`, `>=`, `==`, `!=`, `&&`, `||`, `!`
- **Pipe and alternative**: `|>` chains functions, and `|` answers the first value that is not null
- **Structure**: `if … then … else`, `let … in`, and ranges with `in 1..10`
- **Lambdas**: `fn(x ~> x * 2)` or `x ~> x * 2`. A function can take functions, call
  them and answer them. No expression can recurse, so every program ends
- **Type selectors**: `Int()`, `Float()`, `Bool()`, `String()`, `Null()`, `Date()`,
  `Datetime()`, `Duration()`, `Interval()` and `Data()` read and convert values
- **Schemas**: `{ name: String, age: Int }` validates and converts data. Types can be
  named at the top of a file
- **Guards**: `guard condition in body`, and `check` for postconditions
- **Imports**: `import { Person, double } from './shared'`, resolved at compile time

And the functions of the [standard library](https://elo-lang.org/stdlib):

- **Lists**: `map`, `filter`, `reduce`, `any`, `all`, `find`, `first`, `last`, `at`,
  `contains`, `sort`, `sortBy`, `unique`, `reverse`, `flat`, `join`, `count`, `sum`, `avg`, `min`, `max`
- **Strings**: `length`, `upper`, `lower`, `trim`, `trimStart`, `trimEnd`, `replace`,
  `replaceAll`, `padStart`, `padEnd`, `substring`, `slice`, `split`, `reverse`,
  `contains`, `indexOf`, `isEmpty`, `isBlank`, `startsWith`, `endsWith`, `concat`,
  `chr`, `extract`
- **Numbers**: `abs`, `round`, `floor`, `ceil`, `sqrt`, `PI`, and the 32-bit `u32`,
  `xor32`, `and32`, `or32`, `shl32`, `shr32`, `mul32`
- **Dates**: `startOfDay`, `endOfDay` and their kin for weeks, months, quarters and
  years, `inDays` and its kin for durations, and `start`, `end`, `union` and
  `intersection` for intervals
- **Data**: `fetch`, `patch`, `merge`, `deepMerge`

**Where to read more**

| | |
| --- | --- |
| [Learn](https://elo-lang.org/learn) | a tutorial, with exercises |
| [Reference](https://elo-lang.org/reference) | what every construct means |
| [Standard library](https://elo-lang.org/stdlib) | every function, with examples |
| [Elo on each target](https://elo-lang.org/targets) | what to know about JavaScript, Ruby, Python or PostgreSQL |
| [Your objects as input](https://elo-lang.org/host-objects) | what a program reads of an object that is not plain data |
| [Changelog](CHANGELOG.md) | what changed |

## One language, four targets

Elo is one language, whatever runs it. The reference and the standard library
describe what a program should answer, in words and examples. Each compiler does
its best to give that answer on its target, and corrects the target where its own
operators would give another.

Elo is a **small expression language, for the expressions people write**: a
price with a discount, a deadline, a check on a form, a filter on a record. It
is not made for very long, strange or subtle programs.

- **On such programs, the four targets give the same answer.** A difference is
  a bug, and we fix every one.
- **An expression cannot do anything but compute.** It reaches no file, no
  network and nothing of the host, on any target and however strange it is. A
  way out is a security issue: see [Security](#security).
- **On edge cases, there is no strict guarantee.** We may live with a
  difference that takes an unusual program to see, rather than make the
  language or the code it emits more complex. The ones we know are listed
  [target by target](https://elo-lang.org/targets).

## Security

Elo is designed to run code written by people you don't fully trust. It gives
you a **capability sandbox by construction** — compiled code can't do I/O, can't
`eval`, can't reach host globals — and the compiler itself always terminates and
never emits code you didn't write.

It does **not** bound how much time or memory a legal expression may use. If the
expressions are untrusted, run the compiled output under a memory limit and a
timeout, and pass it plain data (not live host objects). See the
[security page](https://elo-lang.org/security), the
[Running Elo safely](https://elo-lang.org/running-safely) guide, and the
copy-paste reference sandboxes in [`contrib/sandboxes/`](contrib/sandboxes).

**Do not compile untrusted programs to SQL**: a query runs inside your database
server, where there is no sandbox to put it in.

Found a security issue? The security page says how to report it
(the bug bounty program is currently paused).

## Installation

```bash
npm install -g @enspirit/elo
```

This installs `elo`, which evaluates an expression, and `eloc`, which compiles one.
This page is about 2.0, a release candidate that is not on npm yet: until then, npm
gives you 1.3.
To build Elo from its sources, see [Contributing](#contributing).

## Command Line Interface

```bash
# Evaluate an expression, with its input
elo -e "_.x + _.y" -d '{"x": 1, "y": 2}'     # 3
elo -e "map(_, fn(r ~> r.name))" --data-file data.csv

# Compile to js (default), ruby, python or sql
eloc -e "2 + 3 * 4" -t ruby

# Compile a file, with what the code needs to run
eloc program.elo -t python -p

# Compile for an input of a known type, in a given timezone
eloc --input-type '{ total: Int }' --timezone Europe/Brussels -e "_.total * 2"
```

A `.elo` file holds one program: optional imports, optional type definitions, then
one expression. A refusal names its line, its column and its file.

The reference has [every option](https://elo-lang.org/reference#command-line), and
says how [imports](https://elo-lang.org/reference#imports) work.

## Using Elo in JavaScript/TypeScript

`compile()` makes a function of an expression. The function takes the input `_`:

```typescript
import { compile } from '@enspirit/elo';
import { DateTime, Duration, Interval } from 'luxon';

// Compile an expression to a callable function
// Every Elo expression takes _ (implicit input) as parameter
const addTen = compile<(x: number) => number>(
  '_ + 10',
  { runtime: { DateTime, Duration, Interval } }
);
addTen(5); // => 15

// Temporal expressions work too
const inThisWeek = compile<(d: unknown) => boolean>(
  'Datetime(_) in SOW ... EOW',
  { runtime: { DateTime, Duration, Interval }, timezone: 'Europe/Brussels' }
);
inThisWeek(DateTime.now()); // => true or false
```

`runtime` gives the compiled code the luxon classes it uses for dates and durations.
Give a `timezone` when the same program has to answer the same on several hosts.

### The type of the input

A host that knows its data says so. The program is then typed strictly, and refused
with a `TypecheckError` if it can go wrong on such an input. The input is checked
and converted before the program runs:

```typescript
import { compile } from '@enspirit/elo';
import { DateTime, Duration } from 'luxon';

const double = compile<(order: unknown) => number>('_.total * 2', {
  runtime: { DateTime, Duration },
  inputType: '{ total: Int }',
});
double({ total: '21' }); // => 42
// double({ total: 'x' }) throws: .total: expected Int, got "x"
```

See [the type of the input](https://elo-lang.org/reference#input-type) for what
strict typing asks, and for `trustInput`, which leaves the check out.

### When a call fails

A value Elo refuses raises an `EloFailure` — an ordinary `Error` that also says
**what kind** of thing failed, so a host does not have to read that back out of
the message:

```typescript
import { compile } from '@enspirit/elo';
import type { EloFailure } from '@enspirit/elo';

try {
  compile('Pos = Int(i | positive: i > 0)\nRec = { a: Pos }\n_ |> Rec')(input);
} catch (error) {
  const failure = error as EloFailure;
  failure.kind;   // 'schema' | 'missing' | 'constraint' | 'guard' | 'check'
  failure.path;   // '.a' — where in the input, for the schema kinds
  failure.label;  // 'positive' — the constraint, guard or check that named it
}
```

`kind`, `path` and `label` are stable. `message` is for a human, and its wording may
change. The reference has [the details](https://elo-lang.org/reference#javascript-api).

### Compiling a source that imports

An import makes the compiler read a file, so it is a capability the host
grants: pass a **loader**, and the `file` the source came from, which a path is
resolved against. Without a loader, an import is refused.

```typescript
import { compile } from '@enspirit/elo';
import { nodeLoader } from '@enspirit/elo/node';   // reads the filesystem

const run = compile<(input: null) => unknown>(readFileSync('main.elo', 'utf-8'), {
  runtime: { DateTime, Duration, Interval },
  loader: nodeLoader(),
  file: 'main.elo',
});
```

A host can pass its own loader, over a map of sources or a database for instance.

### The limits of a compile

Elo compiles programs somebody else wrote, so what the compiler does for one is
bounded. The defaults are made for an expression a person wrote, and a refusal names
the limit it met. A host that needs more raises that one:

```typescript
import { compile } from '@enspirit/elo';

compile(source, { limits: { maxSourceLength: 500_000, maxDepth: 200 } });
```

The reference has [the list](https://elo-lang.org/reference#limits).

## Lower-Level API

For more control, you can use the lower-level parsing and compilation functions:

```typescript
import { parse, compileToRuby, compileToJavaScript, compileToPython, compileToSQL } from '@enspirit/elo';

// Parse an expression
const ast = parse(`
  let
    x = TODAY,
    y = 3
  in
    assert(x + y * P1D == TODAY + P3D)
`);

// Compile to different targets
console.log(compileToRuby(ast));
console.log(compileToJavaScript(ast));
console.log(compileToPython(ast));
console.log(compileToSQL(ast));
```

## Programmatic AST Construction

A host can build an expression directly, without going through Elo source text
— what a formula builder does when the user picks fields from a menu rather
than typing. The factories produce the same AST `parse()` does, so the
compilers take it unchanged:

```typescript
import { binary, memberAccess, variable, compileToJavaScript } from '@enspirit/elo';

// Build `_.price * _.quantity - _.discount`
const field = (name: string) => memberAccess(variable('_'), name);
const ast = binary(
  '-',
  binary('*', field('price'), field('quantity')),
  field('discount')
);

compileToJavaScript(ast);   // => (function(_) { … return kSub(kMul(_.price, _.quantity), _.discount); })
```

Values come off `_`, the input, as they do in Elo source. A bare
`variable('price')` is **not** a free variable waiting to be supplied — Elo has
no such thing, so the transform refuses it with `Undefined variable: 'price'`.
Bind it with `letExpr` if you need a local:

```typescript
import { letExpr, binary, memberAccess, variable, literal, compileToJavaScript } from '@enspirit/elo';

const ast = letExpr(
  [{ name: 'rate', value: literal(0.21) }],
  binary('*', memberAccess(variable('_'), 'total'), variable('rate'))
);

compileToJavaScript(ast);
```

The AST is **protected**, not public: it may change in a minor release. Pin
`1.2.x` if you build or read one — see [Versioning](#versioning-and-the-public-interface).

An AST must be built in the same JavaScript context as the compiler. One built
in another context (for example a Node `vm` sandbox) is refused with an
`Invalid AST` error, since its arrays cannot be told from forged ones. Build it
in the compiler's context, or pass in values from there.

## Versioning and the public interface

Elo follows [semantic versioning](https://semver.org), which is a promise about
a surface — so here is the surface. Three tiers, and the tier a thing sits in
decides what changing it costs.

**Public — changes only in a major release**

- The **language and the standard library**, and their intended semantics
- The **`elo` and `eloc` binaries**: their options, and their exit codes (`0`
  when code was produced, non-zero when the compiler refused)
- The **TypeScript entry points** for parsing, compiling, evaluating and
  type-checking — `compile`, `parse`, `compileToRuby` / `compileToJavaScript` /
  `compileToPython` / `compileToSQL`, `typecheck`, `getPrelude`, and the module
  loader entry points. `@enspirit/elo` stays importable in a browser;
  `@enspirit/elo/node` is where anything touching the filesystem lives
- Two things that live *inside* the generated code, because a host has to hold
  onto them: a failure's **`kind`, `path` and `label`** (the `message` prose is
  not promised — that is why the kinds exist), and the eleven **`elo_*` PostgreSQL
  prelude function names**, which you install in your database

**Protected — may change in a minor release, always announced in the [changelog](CHANGELOG.md)**

- The **AST**: its node shapes and its factory functions
- The type checker's **`DiagnosticCode`** set. The checker keeps working and
  keeps reporting; which code it uses for a given mistake may be renamed

**Private — no promise at all**

- The **shape of the generated code**. Do not depend on how an expression
  translates, nor on the target language's own dynamic behaviour around it. Elo
  promises what an expression *means*, not what it compiles to
- Everything else reachable from the package: `toEloCode`, the format adapters,
  `locate` / `isLocated` / `formatSourceLocation`, and anything under
  `src/compilers`, `src/bindings`, `src/ir.ts`, `src/transform.ts`,
  `src/stdlib.ts`. Being importable is not a promise

### Which version to depend on

| If you use | Depend on |
| --- | --- |
| the language, the CLIs, or `compile` / `parse` / `compileToX` — Elo as a black box | `^1.2.0` — any `1.x` |
| the AST factories or node shapes, or you branch on `DiagnosticCode` | `~1.2.0` — `1.2.x` only |

In one sentence: **use `1.x` if Elo is a black box to you; pin `1.2.x` if you
build or read an AST, or branch on diagnostic codes.**

### What counts as a breaking change

A program Elo never meant to accept is a **bug fix**, not a break. The compiler
used to accept `round('x')` and `[1, 'two']` on PostgreSQL, and emitted code
that raised or that psql rejected; refusing them breaks nothing that worked.
Where the four targets disagreed, at most one of them was right.

What makes "never meant to" checkable rather than a matter of opinion: **the
acceptance corpus is the specification.** A behaviour asserted by a fixture, on
a target, is promised. A behaviour no fixture asserts is unspecified, and making
the four targets agree on it is a fix — see `test/fixtures/`. The
[known differences](https://elo-lang.org/targets) are edge cases
that are not promised either way.

### Pin the behaviour you depend on

Which means: **if your code relies on something, send us an assertion for it.**
A fixture is the only thing that turns a behaviour you observed into a behaviour
Elo owes you — and it is the cheapest contribution there is, one line:

```elo
assert(startOfMonth(D2026-03-15) == D2026-03-01)
```

Drop it in the right file under `test/fixtures/`, run
`./scripts/regenerate-fixtures.sh <fixture-name>`, and open a pull request. The
suite then runs it on Ruby, JavaScript, Python and PostgreSQL on every commit,
so the day one target disagrees, it is our bug rather than your surprise.

This is genuinely the most useful thing an Elo user can contribute, for two
reasons. An assertion that **passes on all four** targets costs us nothing and
locks the behaviour down forever. An assertion that **fails on one** has found a
portability bug — most of the defects fixed in 1.2.0 were exactly that, four
targets asked the same question and one answering differently. Either way you
end up better off, and you do not need to know how the compiler works to write
one.

If you are unsure whether something is specified, grep the corpus. If it is not
there, it is not promised yet — and that is the gap worth a pull request. See
[HACKING.md](HACKING.md) for running the suite, and `CLAUDE.md` for the fixture
conventions.

## Related work

Enspirit's previous research work includes a lot of places where such expressions
are used, calling for a shared solution for the future.

In many cases, observe that we require compiling expressions that amount to a
single function evaluating on a context object, sometimes a scalar (Finitio),
sometimes a current Tuple (Bmg), sometimes json data received from an API
(Webspicy), or a current Card (Klaro Cards, similar to Bmg's Tuple).

See https://elo-lang.org for more documentation.

### Finitio

The Finitio data validation language supports subtypes by constraints such as:

```finitio
PositiveInt = Int( i | i > 0 )
```

Currently, the constraint expression is written in the host language (js or ruby)
and would require a portable expression language to go further.

See https://finitio.io, https://github.com/enspirit/finitio-rb, https://github.com/enspirit/finitio.js

### Bmg

The Bmg relational algebra requires expressions for the `restrict` and `extend`
operators inspired by **Tutorial D**. We currently rely on ruby code in some cases,
but that prevents compiling relational expressions to SQL :

```ruby
r.restrict(->(t){ t[:budget] >= 120 })
r.extend(:upcased => ->(t) { t[:name].upcase })
```

See https://www.relational-algebra.dev/, https://github.com/enspirit/bmg

### Webspicy

The Webspicy test framework requires a better expression language for data assertions.
We currently rely on an hardcoded expression language that is very limited:

```
assert:
- isEmpty
- size(10)
```

See https://github.com/enspirit/webspicy

### Klaro Cards

The Klaro Cards No-Code tool uses various data expressions here and there :

- Date ranges for Date/time dimensions : `SOW ... SOW+P1W`
- Computed dimensions : `_.budget * 1.21`
- Summary functions : `min(_.budget)`

See https://klaro.cards

## Contributing

```bash
npm install
npm run build
npm test
```

Elo is developed test first, and every behaviour is asserted on the four targets.

- [HACKING.md](HACKING.md): setting up, running the tests, the structure of the project
- [CLAUDE.md](CLAUDE.md): the architecture, and how to add a feature, for developers
  and AI assistants
- [`examples/`](examples): using the compiler from TypeScript

**Using Elo and want to keep it working?** The single most useful contribution
is an acceptance assertion for the behaviour your code relies on — see
[Pin the behaviour you depend on](#pin-the-behaviour-you-depend-on). One line in
`test/fixtures/` turns something you observed into something Elo owes you, and
runs on all four targets on every commit. No compiler knowledge needed.

