# Changelog

All notable changes to Elo are documented in this file.

## [2.0.0-rc1] - 2026-12-30

This is a release candidate: 2.0 is not final, and the language may still change
before it is. The bug bounty program stays paused.

In this major version Elo decides what a program means, where the target language
often did. Many security reports received since 1.0 had one cause:
where Elo did not know the type of a value, an operation meant whatever it means
in JavaScript, Ruby or Python. A program that relied on that answers something
else, or fails. The
[blog post](https://elo-lang.org/blog/20261230-elo-two-dot-zero-rc1) tells the
story and has an upgrade guide.

### The decisions that define 2.0

1. **No coercion.** An operation takes the kinds of value its signature names.
   Any other is an Elo failure of kind `schema`, never the target's idea of it.
2. **`null` and `false` are false, every other value is true**, and `&&`, `||`
   and `!` answer a Bool.
3. **Dividing by zero is a failure.**
4. **A function has a type, and none can be given itself**, so every program
   ends. The compiler infers the types, and there is nothing to write. A function
   can call the functions it is given.
5. **A program has one timezone.** A date is a calendar date in it, and a date
   literal does not say another.
6. **The input is described, not guessed.** `--input-type` checks and converts
   it once, and types the program strictly. `--trust-input` leaves the check out.
7. **Everything is limited, by an option.** The defaults are for an expression a
   person wrote.
8. **SQL is not for untrusted programs.** JavaScript, Ruby and Python are, in a
   sandbox.

### What Elo promises, and what it does not

Elo is a small language for the expressions that people write: formulas, rules,
filters. On such programs, a different answer from one target to another is a
bug, and we fix every bug. Elo is not designed for very long, strange or subtle
programs, and gives no strict guarantee on edge cases: some differences between
the targets remain there, and we may live with them. The ones we know are listed
[target by target](https://elo-lang.org/targets). What a program can reach
is another matter: it can only compute, and that holds for every program.

### Breaking: the language

What each change looks like on your target, with the answers of 1.3, is on its page:
[JavaScript](https://elo-lang.org/targets#javascript),
[Ruby](https://elo-lang.org/targets#ruby),
[Python](https://elo-lang.org/targets#python) and
[PostgreSQL](https://elo-lang.org/targets#postgresql).

**Values and operators**

- An operation on a value of unknown type, such as a field of the input or a
  lambda parameter, checks its kind. An operand the function does not take is
  a failure of kind `schema`.
- Only numbers, strings, dates and durations are ordered, two of one kind at a
  time.
- Equality does not coerce: `1 == '1'` and `0 == false` are false.
- In a condition, `null` and `false` are false and every other value is true. It
  holds for `if`, `guard`, `check`, `assert`, a type constraint and the operands
  of `&&`, `||` and `!`. Write `_.count > 0`, or `!isEmpty(_.name)`.
- `&&` and `||` answer a Bool, no longer one of their operands. For a default,
  write `_.name | 'none'`.
- Dividing by zero is a failure, for `/`, `%`, `0 ^ -1` and a duration.
- `round`, `floor`, `ceil` and `Int` of Infinity are refused, and so are a
  duration multiplied by it and `|> Int` of a whole number no float holds.

**Functions**

- No function can be given itself.
- What is called has to be known to be a function of the program. One taken from
  a list by its position, `first(fs)(1)`, or read from the input, `_.callback(1)`,
  no longer compiles.
  Nor does a choice between two functions that call their operands differently or
  take another number of them, or a program that answers a function which calls
  what the host gives it. See
  [which functions can be called](https://elo-lang.org/reference#lambdas).
- A function is called with the number of operands it takes: `map(xs, fn(x, y ~>
  x))` no longer compiles.
- `assertFails` takes a function: `assertFails(fn( ~> patch([], .a, 1)))`.

**Dates and durations**

- A program has [one timezone](https://elo-lang.org/reference#timezone), by
  default the one of the host. `NOW`, `TODAY` and the period boundaries are read
  in it, and `Date(...)`, `Datetime(...)` and the date fields of a schema convert
  to it a value that says another.
- A date literal says no timezone. Drop the `Z` of `D2024-07-01T12:30:00Z`, or
  write `Datetime('2024-07-01T12:30:00Z')`.
- A date is of the years 1 to 9999.
- An interval that ends before it starts is refused.

**Texts**

- `String` writes one text for a value: `String(PT90M)` is `'PT1H30M'`,
  `String(10 / 2)` is `'5'`, `String(null)` is `'null'`, a Datetime at midnight
  is its date, and a field name that is not an identifier is quoted.
- An emoji is one character: `length('a😀')` is 2.
- Type selectors read [one grammar](https://elo-lang.org/reference#type-selectors):
  `Datetime('2024')`, `Int('1_0')`, `Float('NaN')` and `Duration('P1.5D')` are
  refused. A number in a duration has 15 digits at most, and the hour of a
  datetime is 23 at most.
- A date or a duration literal is held to that grammar too: `D2023-02-29`,
  `PT1H1H` and `PT0.5H` do not compile. Write `PT30M`.
- `chr` refuses a number that is not a code point.
- A field of `extract` may hold a line break, and each separator is found at its
  first occurrence after the one before.

**Records and types**

- An object names each attribute once: `{a: 1, a: 2}` no longer compiles.
- An attribute a type does not name may be absent. With `T = {a: Int, ...: Int}`,
  `x.b` is `Int|Null`. Write `(x.b | 0) + 1`.
- `typeOf` of an interval is `'Interval'`.

### Breaking: options of `eloc` and of the API

- `--input-type T` checks and converts the input before the program runs, as
  `_ |> T` does, and types the program strictly. A field the type does not name
  is refused: write `{price: Int, ...}` for an input that has more.
- `--trust-input` leaves the check out, for data that is of its type already. On
  other data the compiled code has no defined behaviour.
- `--strict` and `--optimize` are gone: `--input-type` does what both did.
  `--typecheck` is short for `--input-type Any`.
- `compile()` and the four `compileTo…` functions take `inputType` and
  `trustInput`. A refused program throws a `TypecheckError` with its
  `diagnostics`.
- `elo -d @file` is gone, and `--data-file <path>` reads the file: a text given
  as data no longer chooses what is read. A `.elo` file is read as data with
  `-f elo` only, which runs it.
- `nodeLoader(folder)` reads the modules of that folder only. A path that leaves
  it, or a link that does, is refused. Give a folder that holds all your modules,
  or none to read any module the process can.
- A program refused by its types is not printed.
- `--strip-guards` needs `--trust-input`.
- `eloc` and `elo` refuse an option they do not know.
- `ELO_MAX_STRING_LENGTH` is gone. Pass `limits: { maxStringLength }` or `--limit
  maxStringLength=…`.

Strict typing now keeps its promise: of 9,780 random programs over a declared
input, run on JavaScript, none that it accepts fails, where 1,454 did. It says
when a result can be null, so `first(xs) + 1` is refused and
`(first(xs) | 0) + 1` is accepted. An empty list is a list of any type, so the
accumulator of `reduce(xs, [], …)` and the other branch of an `if` keep the type of
what they hold. The
[reference](https://elo-lang.org/reference#typecheck) says what it asks.

### Breaking: what a host gives and receives

- A date of the host with an offset is refused where nothing converted it. Write
  `hour(Datetime(_.at))`, or declare the type of the input. An offset of zero is
  accepted.
- A Datetime in the answer is an instant in the timezone of the program: 12:30 is
  12:30+02:00 in Brussels in July. An answer given to another program has to be
  coerced there.
- An answer that is a function has to be known to be one. One inside a record or
  a list, in a single branch, or handed back from the host is refused.
- **The preludes of Python and SQL have to be installed again**, made with the
  limits you compile with.

### Breaking: limits

Every bound is now one `limits` option of the API, and `--limit <name>=<number>` on
`eloc` and `elo`. The [reference](https://elo-lang.org/reference#limits) lists
them. A refusal names the limit it met.

- **Lowered**: `maxStringLength` and `maxOutputLength` from 10,000,000 to
  1,000,000, `maxAstValues` from 1,000,000 to 100,000, `maxModules` from 200 to 50
  and `maxImportDepth` from 32 to 8.
- **New for a program**: the characters of its source (100,000), and how deep a
  `let`, a literal, a function, a guard or a type is written inside itself (4 to 8).
- **New at run time**: how large and how deep a value may be that one operation
  walks, how long a search and an answer may be, and how deep functions run inside
  one another.
- `maxStringLength` holds for whatever builds a text or a list, as `+`, `replace`
  and `join` do.

### Breaking: SQL

- **The SQL target is not for untrusted programs.** See
  [Running Elo safely](https://elo-lang.org/running-safely).
- **A field of the input is a text unless its type is declared.** Write
  `Float(_.price) * 2`, or declare the type of the input.
- **Comparing to `null` works**, so a filter such as `_.status != 'done'` keeps
  rows it used to drop.

The [PostgreSQL page](https://elo-lang.org/targets#postgresql) has the others.

### Added

- **A function can call the functions it is given**, with nothing to declare:
  `let sumBy = fn(xs, get ~> reduce(xs, 0, fn(acc, x ~> acc + get(x)))) in …`.
- A list may hold functions that take the same operands, or records that hold some,
  and `map`, `filter` and their kin can call them: `filter(rules, fn(r ~>
  !r.holds(v)))`.
- `-` between a Datetime and a Date answers a Duration, either way round.
- `--timezone` and the option `timezone`: a name of the IANA database, such as
  `Europe/Brussels`. An abbreviation, such as `BST`, is refused.
- `--trust-input` and `--limit`, described above. `DEFAULT_LIMITS`, `Limits`,
  `InputOptions` and `TypecheckError` are exported.
- `--columns` and the option `columns` of `compileToSQL`: the columns a program may
  read.
- `-P1M`, the opposite of a duration.
- A field is read by one function, `dig`. The option `dig` chooses another, to
  read objects that are not plain data: `attributes`, a ready-made one, or one
  of yours, given to `compile()` or at each call. See [your objects as input](https://elo-lang.org/host-objects).

### Changed

- Schemas read plain records 1.7 to 3.5 times faster, depending on the target.
- A message quotes at most 100 characters of a string, 50 names of a type and 60
  characters of a field name.
- `avg`, and a conditional with branches of different types, no longer take the
  type of one case for the type of all.

### Fixed

- An operand that is itself an operation keeps its parentheses.
- Two `let` of the same name, neither inside the other, are two variables: a
  function keeps the value it was written under. This holds for the names of
  imported modules too.
- A datetime literal keeps its fraction of a second.
- Many functions answered differently on one target. The fixes are listed on the
  page of each target, linked above.

### Security

- No target is written as text any more: each compiler builds its output from a
  closed list of what Elo may write, and a string from a program can enter it only
  as a string literal or a validated name.
- A native operation on a value of unknown kind does not compile in Elo's own
  source, so a binding cannot forget the check.
- On SQL, reading a field of the input could run the input as a query (reported by
  0xYoung).
- Compile cost follows the size of the program. A few hundred characters could take
  minutes (nested `patch()` on SQL reported by 0xYoung), and so could less than 100 KB
  of wide records under a declared input type.
- One call into the host is bounded, where a search or a walk of a value could run
  for minutes without a timeout being able to interrupt it.
- A JavaScript string cannot close a script element.
- `inputType` given as an AST is checked to be a type, and an imported type is
  checked by the names of its own module.
- A record whose fields a program cannot see is refused, where they read as null. See
  the keys of a record on [Ruby](https://elo-lang.org/targets#ruby).
- A program keeps the limits it was compiled with, whatever else runs in the same
  process. On [Ruby](https://elo-lang.org/targets#ruby) another program could replace
  them.
- The reference sandboxes hold what they promise: the answer crosses to the host as
  JSON of a bounded length, the Node worker refuses to run without its heap cap, and
  a program sees none of the host's environment variables. On PostgreSQL the setup is
  new: a query could leave the restricted role and lift its timeout, and another role
  of the database could replace a function of the prelude. **Follow it again** if you
  copied the one before: [Running Elo safely](https://elo-lang.org/running-safely).
- The playground runs programs in a worker without access to the site or the network,
  and stops them after five seconds. A link could freeze the page, and again at each
  later visit.

The test suite now runs every function on every kind of value, and every operator
inside every other, and compares the targets.

## 1.x

The entries of 1.2 and 1.3 below are summaries. The
[changelog of 1.3.0](https://github.com/enspirit/elo/blob/v1.3.0/CHANGELOG.md) has
their full text, with the detail of each fix and advisory.

## [1.3.0] - 2026-12-28

Security fixes, and two families of functions contributed by Simon Mulquin.

**Before you upgrade**: on PostgreSQL, install the prelude again. Decimal
arithmetic there now rounds as elsewhere, so `0.1 + 0.2 == 0.3` changes from true
to false, and an Int sum, difference or product is a `bigint`.

### Added

- 32-bit integer functions, for hashes and seeded generators: `u32`, `xor32`,
  `and32`, `or32`, `shl32`, `shr32` and `mul32`.
- `sqrt` and `PI`.

### Changed

- A Float is a double on PostgreSQL too.
- A missing value is refused by an ordering, `_.score >= 0`, and by `length`. Test
  it with `isNull` first.

### Fixed

- Integers do not overflow at 2^31 on PostgreSQL, and `2 ^ 0.5` answers as
  elsewhere.
- `%` on Floats with a tiny remainder is exact on JavaScript.

### Security

- A data path given as a function could call a Ruby method of the host's objects —
  reported by Reyyan Ahmed
- A field read on a value that is not a row ran a function in SQL — reported by
  Sorey Evm
- A sign in front of a sign started a comment in SQL — reported by nonbangkok
- A program built as an AST could name a type `constructor` — reported by Mustafa
  Raed
- Applying a value that is not a function, inherited key names in the equality of
  records, a missing field in an ordering, `length` of a host object, `concat`
  changing the caller's string, and `String` of a list on Ruby — reported by Reyyan
  Ahmed
- `*` on a list of unknown type repeated it on Ruby — reported by Atsushi Sada
- Compile time on nested bindings, on many types of one name and on wide unions —
  reported by Dirga Busri
- Compile time on types that reuse others, and on nested calls. Compiled code is
  limited to 10,000,000 characters — reported by Sorey Evm

## [1.2.5] - 2026-12-04

Security fixes. The emitted code changes shape: every bound name is now `v_`
followed by the Elo name.

### Security

- A bound name could be a keyword of the target (GHSA-pr53) — reported by manus-use
- Labels and `extract` templates of an AST could run code in the compiler
  (GHSA-3j7r) — reported by Torch4084
- Unbounded cost of `round(x, n)` on Ruby and Python (GHSA-65cf), of a call with
  many arguments (GHSA-g6vp), and a stack overflow of the parser (GHSA-76c4) —
  reported by axelixy

## [1.2.4] - 2026-11-08

A second security pass over the classes of bugs that 1.2.3 fixed.

**Before you upgrade**: these now fail instead of answering: `^` and `patch` past
`ELO_MAX_STRING_LENGTH`, and `%` with an operand that is not a number. `at()` with
an index that is not an integer answers null.

### Added

- `eloc --force-dynamic`, for Elo's own tests.

### Security

- `at()` with a typed index could reach host functions on JavaScript.
- Date literals and `extract()` templates of an AST could run Ruby code.
- An Elo type name replaced a Ruby constant for the whole process.
- `__proto__` was not a plain key in `deepMerge` and in a schema, on JavaScript.
- `*`, `%` and `^` on values of unknown type could allocate without bound.
- A long member chain or condition overflowed the stack of the compiler.
- A line separator in an `extract()` template emitted invalid JavaScript.

### Internals

- What the emitted code may contain is written down and enforced by the build.

## [1.2.3] - 2026-11-07

A security release. **On PostgreSQL, install the prelude again.**

### Security

- `at()` could reach arbitrary code on JavaScript — reported by Mykhailo Shushman
  (squ11z1)
- SQL injection through the object form of `fetch`, and through date and duration
  literals, of an AST — reported by squ11z1
- `patch` with a large index allocated without bound, and so did string repeat and
  padding on SQL — reported in part by squ11z1
- `replace` and `replaceAll` insert the replacement literally — reported by squ11z1
- A guard of an AST could inject Ruby code

## [1.2.2] - 2026-11-07

Fixes of answers that differed between targets. **On PostgreSQL, install the prelude
again.**

### Fixed

- `Int()` and `Float()` of a string read the same grammar everywhere:
  `Int('010')` is 10, and `Int('12abc')` is refused.
- `split(s, '')` answers the characters of the string everywhere.
- An `if` used as an operand, and an expression given to a string function, keep
  their parentheses.
- The path of a refused value is `.` on Ruby too when it is the whole input.
- The Node sandbox of `contrib/` runs programs that use dates and durations.

## [1.2.1] - 2026-11-03

### Security

- Complete the fix of 1.2.0: member access, `fetch` and `patch` read an own property
  or null on JavaScript, never one a value inherits. Backported to 1.1.3 and 1.0.5

## [1.2.0] - 2026-11-03

Elo gains an optional type checker. A `.elo` file becomes a program, which can open
with type definitions and import other files. And the PostgreSQL target is tested for
what it answers, which uncovered many fixes.

### Before you upgrade

- An ill-typed call, such as `round('x')` or `'hello' - 5`, is refused at compile
  time.
- `let` binds each name once: `let x = 1, x = 2 in x` is refused. A nested `let` may
  shadow a name.
- `/` is real division and `%` takes the sign of the divisor, everywhere: `7 / 2` is
  3.5 and `-7 % 3` is 2. `round(2 ^ -1)` is 1.
- Elo now says [what it promises](README.md#versioning-and-the-public-interface):
  use `1.x` if Elo is a black box to you, and pin `1.2.x` if you build or read an
  AST. A type definition node holds a list of `definitions`.

### Language

- **Type prelude**: a source may open with `Person = { name: String }`.
- **Imports**: `import { Person, double } from './shared'` and `import './lib' as
  lib`, resolved at compile time.
- `^` answers a Float.
- `Duration` and `Data` are usable as schema types.
- A function read from a record can be bound to a name and called.

### Added

- `eloc --typecheck`, `--strict`, `--input-type` and `--optimize`: an optional type
  checker, which reads declared schemas and reports every problem at once.
- Every compile-time refusal names its line, its column and its file.
- A failure has a `kind`, a `path` and a `label`.
- `compile()` takes a `loader` and a `file` for imports, and `nodeLoader` comes from
  `@enspirit/elo/node`.
- `eloc --prelude-only -t sql` gives the functions to install in the database.

### Fixes

- A `.elo` file is one program. `--lines` reads one expression per line.
- `let x = 1 in let x = x + 1 in x` is 2, and leaves the outer `x` alone.
- A comparison inside a comparison is parenthesised.
- `fn( a, a ~> a )`, two types of one name, and `Interval` as a schema type are
  refused.
- More than 100 type definitions compile.
- Adding, scaling and subtracting durations keep their months, on every target.
- PostgreSQL: lists written in place, empty lists, fields of a record, `flat`, `sum`
  with an initial value, and `floor` and `ceil` of a value of unknown type. A list
  that it cannot hold is refused.
- Ruby: the difference of two datetimes and the period boundaries, for values of
  unknown type.
- JavaScript: `reverse` of a list. Python: `flat` of a flat list.

### Security

- Close a sandbox escape on JavaScript through a `fetch` key and a `__proto__` field
  — reported by Arthur Deierlein (c0rydoras). Backported to 1.1.2 and 1.0.4

## [1.1.1] - 2026-11-01

A patch release: one security fix and one portability fix, no behaviour
changes. The same two fixes ship in the conservative 1.0.3 patch for projects
pinned below 1.1.0.

### Security

- Stop the parser going exponential on nested `let`, `guard` and `check`
  bindings, closing a compile-host denial of service. A 390-character
  expression such as `let a = 1 in` repeated 30 times never finished parsing;
  20 levels took a second, and each further pair of levels quadrupled it. The
  cause was the `in` keyword being overloaded between a binding and range
  membership (`x in 1..10`), told apart by a speculative parse that re-parsed
  the whole remaining expression at every level. The speculation is now skipped
  where it could never have succeeded. Parsing accepts and rejects exactly what
  it did before — verified by comparing both parsers over 1372 expressions —
  and 40 levels of nesting now parse in milliseconds

### Fixes

- Guard `process.env` access so the runtime loads in a browser, where it is
  undefined

## [1.1.0] - 2026-10-31

### Security

Hardening of the parser, transform, and runtime against denial-of-service and
sandbox-escape vectors, most reported under coordinated disclosure. All of
these also ship in the conservative 1.0.2 patch release.

- Bound parser recursion depth on every self-recursive descent (prefix operators, exponentiation, guard sugar, type definitions), closing a stack-overflow denial of service — reported by uaaw
- Count type-expression nesting against the depth guard in both the parser and the transform, closing a stack-overflow denial of service — reported by Atsushi Sada
- Reject applying a value not known to be a function, closing a Y-combinator non-termination denial of service — reported by Atsushi Sada
- Validate identifier-shaped type-node fields (subtype-constraint variable, schema keys, type names) in every compiler, closing an AST-API injection gap left open after the 1.0.1 fix — reported by Atsushi Sada
- Enforce the meta-property denylist inside the `fetch()` runtime helper, closing a prototype-chain bypass via variable, array, or concatenated keys — reported by uaaw
- Reject array multiplication (`[1] * n`), closing an unbounded-allocation denial of service — reported by Atsushi Sada
- Enforce the meta-property denylist inside `patch()` as well as `fetch()`
- Bound string repetition (`'a' * n`) and padding (`padStart`/`padEnd`) to a configurable maximum length (`ELO_MAX_STRING_LENGTH`, default 10,000,000), closing an unbounded-allocation denial of service
- Document the data contract for the `_` input: Elo operates on plain data, and passing host-language objects can run their own methods on the Ruby and Python targets

### Fixes

Nine defects that produced a wrong value rather than an error. Seven were
found by running the same program in several targets and comparing; the last
two were reported from production by Bricks, where the documented way to read
a key containing a dash was the thing that introduced the defect.

- Fix Python dropping parentheses when an operand's type is not statically known: `12 * (x + y)` compiled to `12 * x + y` whenever an operand was a lambda parameter, a member access, or anything else typed `any`
- Fix Python unary operators losing their operand's grouping: `-(a + b)` compiled to `-a + b`, even for integer literals
- Keep float literals afloat: `1.0` compiled to `1`, since `1.0` and `1` are the same JavaScript number and the decimal point was lost at parse time
- Fix `/` truncating in the Ruby target: Ruby truncates `Integer / Integer`, where Elo's `/` is real division
- Fix type selectors losing their operand's grouping: `Float(10 - 8) / 4` evaluated to 0.5 in no target — Ruby emitted `10 - 8.to_f / 4`, JavaScript `10 - 8 / 4`
- Make `round` agree on half-way values across all four targets: halves now round away from zero everywhere
- Fix `elo -e` and `eloc -e` dropping a multi-line expression whose first line is a comment — it printed nothing and exited 0
- Fix `at()` and `first()` leaking their nullish fallback into the caller in the JavaScript target: `count(first(list))` returned the element instead of its size, and `count(at(obj, 'a-key'))` returned the value — reported from production by Bricks
- Fix string functions emitting unparseable JavaScript on an integer literal: `upper(42)` compiled to `42.toUpperCase()`, where the dot reads as a decimal point
- Fix `replace()`/`replaceAll()` treating the search string as a regular expression on PostgreSQL while every other target matched it literally: `replace('a.b.c', '.', 'X')` now gives `aXb.c` on SQL too, and the ReDoS surface is gone

**Warning**: the four fixes above that concern arithmetic change results that
were previously wrong. `7 / 2` was 3 in Ruby and is now 3.5; `round(2.5)` was
2 in Python and is now 3; `round(-2.5)` was -2 in JavaScript and is now -3;
`1.0 / 4` was 0 in Ruby and is now 0.25. Code that compensated for any of
these needs revisiting.

### Diagnostics

- Distinguish a function name that does not exist from one whose signatures do not match: `concat('a','b','c')` now reports `No signature of concat accepts concat(String, String, String). Known: concat(String, String), concat(Array, Array)` instead of `Unknown function`

### Language

- Let bindings no longer consume nesting depth. `let a = …, b = …` was desugared into nested single-binding lets, so each binding cost one level and the transform depth guard — intended for deeply nested expressions — capped a program at 100 bindings. The guard is unchanged for genuine nesting.

### Standard Library

- Add `round(x, n)` to round to `n` decimal places, with the same half-away-from-zero rule
- Add the two-argument `min(a, b)` and `max(a, b)` alongside the list forms, so that `max(min(x, hi), lo)` no longer builds lists to compare two numbers. They compare rather than coerce, so they reach beyond numbers as the list forms do
- Add `slice(s, start, end)` for extracting a substring by start and (exclusive) end index — the pair to `substring(s, position, length)`
- Add `chr(n)` to write the character for a Unicode code point, so invisible characters such as a non-breaking space need not travel literally in source

## [1.0.1] - 2026-04-20

### Security
- Fix Ruby interpolation injection vulnerability in string literals and subtype-constraint labels — reported by Atsushi Sada
- Validate identifier and numeric-literal IR nodes in all compilers to prevent AST-API injection attacks — reported by Atsushi Sada
- Forbid member access on `constructor`, `__proto__`, `prototype`, and other meta-properties to prevent JavaScript sandbox escape via the `Function` constructor chain — reported by Atsushi Sada
- Fix constraint/guard label escaping in JS and Ruby emitters: switch to JSON-style (JS) and double-quoted-with-`#`-escape (Ruby) so backslash-terminated labels no longer break out of the string literal
- Extend the meta-property denylist to `fetch()` datapath segments and string keys, closing a runtime bypass of the member-access guard

## [1.0.0] - 2026-03-25

### Language
- Add `Date` as a built-in type selector for data schemas (e.g., `let Event = { date: Date } in data |> Event`)
- Add `extract()` for mustache-style text extraction (e.g., `extract('Hello Alice', 'Hello {{name}}')`)

### Standard Library
- Add `isNotNull(value)` function as inverse of `isNull()`

### Fixes
- Fix CodeMirror duplicate instance error in website build

## [0.9.14] - 2026-02-19

### Fixes
- Fix `min` and `max` on DateTime arrays in JavaScript: preserve DateTime type instead of converting to Int

## [0.9.13] - 2026-02-18

### Fixes
- Fix `Int()` conversion on alternative expressions with any-typed first value (e.g., `Int(tuple.x|0)` now correctly converts string values)
- Unify `fetch` path semantics: `fetch(data, 'key')` now works as single-segment path, and `fetch(data, ['a', 'b'])` traverses `data.a.b` consistently with `fetch(data, .a.b)`.
  **Warning**: code using `fetch(data, [.a, .b])` to extract multiple values into an array will break; use `[fetch(data, .a), fetch(data, .b)]` instead.

## [0.9.12] - 2026-02-04

### Standard Library
- Add `union(Interval, Interval)` and `intersection(Interval, Interval)` arithmetic functions
- Add `Duration(Interval)` conversion function

### Security
- Restrict member access and method calls to data types only, preventing exposure of runtime internals

### Website
- Indent stdlib subsections in mobile menu for better readability

## [0.9.11] - 2026-02-04

### Language Features
- Add `Interval` type with selector and `start`/`end` accessors

### Standard Library
- Add `count(List)` summary function (alias for `length`)
- Add `sum(List)` and `sum(List, initial)` summary functions
- Add `avg(List)` summary function (returns `null` on empty lists)
- Add `contains`, `find`, `sort`, `sortBy`, `unique`, `flat` List functions
- Add `reverse`, `trimStart`, `trimEnd`, `isBlank` String functions

## [0.9.10] - 2026-01-31

### Standard Library
- Add `min` and `max` functions for lists (returns `null` on empty lists)
- Add `startOfDay`, `endOfDay`, `startOfWeek`, `endOfWeek`, `startOfMonth`, `endOfMonth`, `startOfQuarter`, `endOfQuarter`, `startOfYear`, `endOfYear` for Date and DateTime values

### Fixes
- Fix SQL `endOf` period boundaries: use second-level precision instead of day-level
- Fix Ruby `startOf`/`endOf` on Date inputs to return DateTime consistently

## [0.9.9] - 2026-01-31

### Language Features
- Allow pipe operator (`|>`) in `let` binding values without requiring parentheses

### Fixes
- Fix operator precedence bug in alternative expressions for JavaScript and Python compilers

## [0.9.8] - 2026-01-31

### Testing
- Add Python compiler unit tests — contributed by [cyberpsychoz](https://github.com/cyberpsychoz)
- Fix Windows compatibility in test scripts — contributed by [cyberpsychoz](https://github.com/cyberpsychoz)

## [0.9.7] - 2026-01-27

### Security
- Fix code injection vulnerability in date/datetime/duration literal emitters (all targets) — reported by [naoyashiga](https://github.com/naoyashiga)

## [0.9.6] - 2026-01-27

### Language Features
- Allow trailing commas in lists, tuples, function arguments, and type definitions

### Fixes
- Fix blog post examples and add validation tests
- Show error output when acceptance tests fail

### Testing
- Unify website example tests with full evaluation

## [0.9.5] - 2026-01-03

### Language Features
- Add guard and check expressions for runtime validation
- Add labeled subtype constraints (Finitio-style) with better error messages
- Add polymorphic fetch for extracting multiple paths into tuples or lists

### Playground
- Add fetch-to-tuple and fetch-to-list examples
- Reorganize examples dropdown to match Reference structure

### Documentation
- Document guards on home page, Try, and Learn sections
- Add blog post about guards, checks, and polymorphic fetch

### Fixes
- Fix Ruby syntax error in labeled constraint error messages

## [0.9.4] - 2026-01-03

### Language Features
- Add Null type selector for null checking in type definitions
- Add String selector for converting values to strings
- Validate type references at compile time

### Tools
- Add CSV input/output format support with pluggable adapter architecture

### Playground
- Add JSON output toggle
- Display output as Elo code instead of raw JSON
- Add input data support to clickable examples
- Improve UX for examples with input data
- Refactor layout with vertical flow

### Website
- Fix link visibility in dark mode
- Redesign home page with "What Makes Elo Different" section
- Refactor CSS into modular design system architecture

### Documentation
- Reorganize Reference documentation structure
- Clarify DataPath as syntax sugar over List
- Improve contributor documentation

## [0.9.3] - 2025-12-28

- Add Get Started section and button on website
- Fix compile API to return raw function without auto-executing
- Add blog post announcing Elo 0.9.x

## [0.9.2] - 2025-12-28

- Add `--version` flag to `elo` and `eloc` CLIs
- Add `elo` binary to npm package

## [0.9.1] - 2025-12-28

First published npm release.

### Language Features
- Expression language compiling to JavaScript, Ruby, and PostgreSQL SQL
- Data types: Number, String, Boolean, Date, Datetime, Duration, List, Tuple, Null
- Operators: arithmetic, comparison, logical, pipe, alternative
- Control flow: if/then/else, let bindings
- Functions: lambdas, closures, single-param sugar syntax
- Type definitions (Finitio-like) with constraints

### Standard Library
- String manipulation (15+ functions)
- Numeric operations
- Temporal functions and keywords (NOW, TODAY, SOD, EOD, etc.)
- List operations (map, filter, reduce, any, all, etc.)
- Data path navigation and patching

### Tools
- `eloc` compiler CLI with multiple output formats
- `elo` evaluator CLI for quick expression testing
- `compile()` API for JavaScript integration
- Try Elo web playground

### Documentation
- Comprehensive Learn section for beginners
- Language reference
- Stdlib browser with search
- Interactive exercises
