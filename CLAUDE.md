# Claude Development Guide for Elo

This document provides instructions for AI assistants (like Claude) working on the Elo compiler project.

## Project Overview

Elo is a small expression language that compiles to three target languages:
- **Ruby**: Server-side scripting
- **JavaScript**: Client-side execution
- **PostgreSQL SQL**: Database queries

The compiler translates Elo expressions into semantically equivalent code in each target language.

## Design principles

Following the vision, design and implementation choices MUST target a language that stays simple, well-designed,
portable and safe, in that order. We SHOULD always restrict Elo's powerfullness if a wanted feature leads to a
violation of those principles.

**CRITICAL** when adding a language construct or stdlib function, you MUST also document it in README (no details)
and on website (with example).

**CRITICAL** Elo is one language, whatever runs it: the documentation says what a program should answer, not what a target does. README,
CHANGELOG, Learn, Reference and Stdlib describe a construct or a change in Elo's terms, in one or two sentences, without
naming how each target behaves. What only the user of one target needs to know (running the code, what the host exchanges
with it, a known edge case, an answer that changed there) goes in the section of that target in
`web/src/pages/targets.astro`, and the other pages link to it. A changelog entry says what changes for the user, and
the details of a fix go in the commit and the task.

## Architecture

Elo currently has the following components :

* A parser (`src/parser.ts`)
* AST types and factory (`src/ast.ts`)
* Type system (`src/types.ts`)
* Intermediate Representation with type inference (`src/ir.ts`, `src/transform.ts`)
* The type of the input: strict typing, and the reading on entry (`src/input.ts`, `src/held.ts`)
* The types of the functions, inferred: what may be called (`src/functions.ts`)
* Import resolution, by inlining (`src/modules.ts`, filesystem part in `src/node-loader.ts`)
* Standard library abstraction for type-based dispatch (`src/stdlib.ts`)
* One compiler per target language (`src/compilers/*.ts`)
* The code Elo can write, as constructors: `src/compilers/code.ts` (shared), `sql-code.ts`, `js-code.ts`, `ruby-code.ts`, `python-code.ts`
* A binary command (`bin/eloc` and `src/cli.ts`)
* A try-elo website to demonstrate Elo (`web/`)

### Compilation Pipeline

1. **Parse**: Source → AST (`parser.ts`)
2. **Transform**: AST → Typed IR (`transform.ts`) - infers types and rewrites operators as function calls
3. **Emit**: IR → Target code (`compilers/*.ts`) - uses `StdLib` for type-based dispatch

## Security invariants

Elo's own semantics are safe. Every security bug so far — twelve of them, see
`.claude/tasks/done/0241`, `0242`, `0243` — came from the seam where Elo's
semantics are delegated to a target that has **more** semantics than Elo does.
Not one was a missing idea: in every case the correct code already existed
elsewhere in this repository and one path did not use it.

So these are not "think about security" reminders. They are keyed to the moment
you are writing the code, because the person who opens a door is never the
person reading a section called security.

**When you add or touch an emitter that embeds a value in target syntax**
(a literal, a key, a label, a regex, an identifier):

* Use the target's escaper, which is the `str` of its code file. **Never
  `JSON.stringify` for Ruby** — a Ruby double-quoted string interpolates
  `#{...}`, `#@ivar`, `#@@cvar` and `#$gvar`, and `JSON.stringify` does not
  escape `#`. For an identifier position use `assertSafeIdentifier`.
* **No target is written as text.** Every compiler and binding builds `Code`
  values with the constructors of its code file — `src/compilers/sql-code.ts`,
  `js-code.ts`, `ruby-code.ts`, `python-code.ts` — and each file is the whole
  of what an emission may contain: its lists of functions, operators, types,
  methods, properties and names, one string writer, and no form for a field of
  an SQL expression, for a computed member access in JavaScript, for `send` in
  Ruby or for a dunder in Python. A string
  cannot become code, at build time (`Code<'sql'>` is its own type) or at run
  time (the constructors check, and `src/compilers/code.ts` issues the one
  function that makes a `Code` to one file per target). If the code you need
  has no constructor, add one in the target's file, with its names in a list —
  that is the decision about what Elo may write. Do not add one that takes
  code as a string: `code-contract.unit.test.ts` feeds every constructor of
  every target hostile text, and scans the emitters for text and for casts.
* In SQL, a field whose type nothing says is read as text, and two texts are
  ordered as text: `'10' < '9.5'`. The read is marked (`textOfUnknownType`) and
  `<`, `>`, `<=`, `>=`, `LEAST`, `GREATEST` and `ordered` refuse two marked
  operands. A new form that orders its operands asks the same.
* In SQL, `x.name` is `name(x)` whenever `x` has no such column, quoted or
  not. Never emit a member of a parameter or of an expression: read the field
  from `to_jsonb(x)`. How `$1` is bound is the host's choice, not something an
  emitter may assume.
* An operand used many times is named in a one-row subquery (`fromRow`, `letChain`), and
  each of these ends with `OFFSET 0`: PostgreSQL writes any other back into the query, once
  per use, and names built on one another double in the planner with the data they hold.
  `test/acceptance/test-sql-plan.js` measures the plan; a new such form is a shape there.
* On SQL the program is trusted and the data is not. An untrusted program there is out of
  what the security page promises, because nothing can cap a query; what data can do to an
  ordinary program is in it. On the three other targets neither is trusted.
* The threat model covers values arriving through the **compiler AST API**, not
  only through the parser. "The lexer cannot produce that character" is not a
  defence; it is a reason the bug is quiet.
* No target writes a regex literal: a pattern is a string literal, which
  `match` reads as a regular expression. A literal is closed by `/` after an
  escaped backslash, in JavaScript by U+2028/U+2029 too, and in Ruby it
  interpolates.

**When you add a stdlib binding**: register the `any` signature too, and make
the two paths agree.

* A native operator on an `any` operand reaches overloads Elo never asked for:
  Ruby/Python `String * Int` repeats unbounded, `String % x` is `sprintf`,
  `Int ** Int` is an exact bignum. If a bound lives in a prelude helper, **every**
  path must call it — typed, dynamic, and all four targets.
* A bound is not only about `any`. `/` and `%` by zero are Infinity, NaN or
  the host's own error depending on the target, with both operands typed: the
  typed binding calls the helper too, unless the divisor is a number written
  in the program and not zero (`isNonZeroNumber`).
* A native accessor on an `any` operand reaches the host object model: the JS
  prototype chain (`constructor`, `__proto__`), Python dunders. Index through
  the guard helper, not `x[k]`. The rule, measured over the whole emitted
  corpus and true today: **emitted JavaScript contains no computed member
  access outside a prelude helper, except with a numeric-literal index.** If
  your emitter would break that, it is the bug, not the exception.
* Assert both paths, as "Testing the dynamic dispatch path" below requires.

**When an operand's type is not known**, the check is not yours to write, and
forgetting it does not compile. The walk marks an operand typed `any` that
`kArg` does not check, and a constructor that applies the target's own
operator, method or property to an operand asks for it with `proven`
(`src/compilers/code.ts`), which refuses a marked one. When you add a
constructor, read with `proven` every operand the target's semantics apply to,
and with `text` only what is passed along; `unknown-kind.unit.test.ts` lists
which operand of which constructor accepts an unknown kind, and a new entry is
a decision.
`src/operands.ts` derives, from the signatures in `src/typedefs.ts`, the kinds
each position of each function takes, and the emitter wraps an `any` operand in
`kArg` / `k_arg` before the binding sees it, and an operand of a known type
the function does not take as well: known is why nobody looked at it, and with
another operand unknown the call takes the implementation written for anything.
A helper that takes two operands
together (`kAdd`, `kLt`, `kEq`) checks them itself and is listed in
`CHECKED_TOGETHER`. So: give a new function its signatures, and do not emit a
native operator on an `any` operand "because the helper would be overkill".
A type the table declares is a promise about the value: a function that can
answer null declares `any` (`avg`, `indexOf`, `first`).

**A program has one timezone, and it is an argument.** `ctx.timezone` is handed
to the helper that needs it (`kNow`, `pDatetimeIn`, `elo_datetime`, …), never
written into a helper or a prelude, and never taken from the machine or the
session: no `DateTime.now()`, `Date.today`, `CURRENT_DATE` or bare
`::timestamptz` in a binding. A date Elo made is a calendar date and carries its
mark (see `kIsCalendar`), so that it is not converted twice.
`test/acceptance/test-timezone.js` runs under three machine timezones.

**When you write a string parser** (a selector, a schema type): match the one
grammar first, then hand the string to the target's parser. The grammars are the
patterns of `src/grammars.ts`, one text for the four targets, which a literal is
held to as well (`assertTemporalLiteral`): do not write another beside a helper.
`test-one-grammar.js` asks the same texts of every target. `Date.parse`,
`::timestamp`, `float()` and `Duration.fromISO` each read a different language.

**A type chooses the implementation; it never proves the value.** The type of
a field comes from a model of the record, the type of the input from a
declaration nobody checks, the type of a lambda parameter from the checker,
and each has been wrong with a bare operator written on it. So the walk
(`builtProven` in `src/compilers/_emit.ts`) keeps the two apart: an operand is
proven when it is a literal, the answer of one of Elo's functions, a name bound
to one, or a choice between proven values. Any other typed operand is wrapped
in `kArg` / `k_arg` with the kinds of its type before the typed implementation
sees it, and a value that breaks its type is a failure of kind `schema`. Do
not make a new node kind proven because its type "cannot be wrong": that
sentence is the bug. `test-matrix.sh` compiles every function once per
signature with its operands declared, hands it every kind of value, and asks
for the untyped answer or an Elo failure; `proven-operands.unit.test.ts` pins
where the line is.

**No two locals of a program have one name.** Ruby and Python have no scope for
a `let`: it assigns in the function around it, so a function written under one
`let x` reads the `x` of another, and the proof above is of the wrong value.
`localName` (`src/transform.ts`) gives each local a name used nowhere else in the
program. A new form that binds a name takes it from there, unless every target
gives it a scope of its own, as a parameter has.

**A condition is read by one rule: neither null nor false.** A target's
native `if`, `&&` or `not` on a value of unknown type is that target's idea of
true. The walk hands the target a Bool: `emitCondition` for the condition of
`if`, of a guard and of a type constraint, and the operands of the functions
in `CONDITIONS` (`src/operands.ts`), each wrapped in the truth helper
(`kTruthy` / `k_truthy`) unless it is a Bool by how it was built. A new form
that branches on a value emits its condition with `ctx.emitCondition`, never
with `ctx.emit`.

**The input is read by a type, or vouched for, and nothing else.** The two
options `inputType` and `trustInput` are resolved in one place, `readInput`
(`src/input.ts`), which every compile function calls: strict typing, then `let _
= _ |> T` written around the program, so an input is read by the schemas the
language has. There is no second way to check a value: do not write one. SQL has no
schemas, so there `_` is `elo_input($1, T)` of its prelude, which reads the same types with
the same answers: `test/acceptance/test-declared-input.js` runs each case on the four
targets, and a change to a parser is a case there. What `elo_input` cannot read (a
constraint) is refused when compiling, never dropped. A parser of the prelude is
`(v, w)` and answers the value; a refusal is written in `w[2]` by `pFail`, the
path is added on the way out by `pUnder`, and `pRead` raises. Do not make a
parser answer an object that says whether it succeeded: a schema would build one
per field of every record it accepts. What
that proves is followed by `src/held.ts`: a field of the input, an element of
one of its lists, a name of either. It is read off how a node is built, never
off a type the checker gave, and it is on only under a declared input. A new
case there is a decision about what is known by construction, and the `read`
and `trusted` modes of the matrix are what holds it.

**Every function has a type, and `Any` is never called.** Elo terminates
because a function cannot reach itself, and the only way round is to receive
oneself and call what was received. `src/functions.ts` infers simple function
types over the AST: a function that calls its operand takes a function, and one
that would be given itself has no type. Two rules hold the promise, and neither
may be relaxed: `Any` is never called nor given where a function is taken, and
anything may be given where `Any` is taken, and is `Any` from then on. These
are not the types of `types.ts`, which come from models and declarations and
prove nothing about a value: never let one of those make a value callable. A
function has the type of the lambda it was written as, read off how the program
is built, and everything else is `Any`. A new standard function that calls an
operand declares it `fn` in `typedefs.ts` and says in `GIVEN` how many operands
it gives. The elements of a list are of one type, and only `typeOfList` hands
them on, to the function and in the answer of `map`, `filter`, `sortBy` and
`find`: anything else a function of the library gives or answers is `Any`. A new node kind is a case
of `typeOf`, and `Any` is always right. The transform refuses and the checker
reports what this one reading says, whether `f(x)` is a call of the program is
asked of it (`calls`), and `function-types.unit.test.ts` lists the doors.
Inferring is asking things of parameters, and what is asked is never dropped
nor put off: a refusal inside it is thrown, not caught to answer `Any`; a
parameter that becomes `Any` is fitted again where it was given; no type waits
to be read, because a `let` type copied meanwhile loses what is asked later
(two reviews broke two versions that waited); and a walk of a type is counted
at each step (`Work.step`), not at the next node. A field nobody reads
(`fieldsRead`) is `Any` from the start, which is what keeps wide records cheap.
What a host gives to the function a program answers is `Any` (`answered`), and
a function the types did not follow to the answer is refused when it runs
(`kResult`). `function-types-random.unit.test.ts` holds all this against two
readings that share nothing with it: add there the program of a new hole.

**The Ruby helpers of a program are its own.** A `def` defines a method on
whoever runs it, so `program()` in `ruby-code.ts` defines them once on an object
made for the program, and the limits of its compile with them. Nothing of an
emission is a method, a constant or a variable of the host:
`test-ruby-host.js` runs two programs on two threads.

**A function that runs is counted.** A type says that a program ends, not that
the host has room for it: a call of a function of the program goes through
`kApply` / `k_apply`, and one handed to the library by a name through `kRun` /
`k_run`, which count how deep the functions run (`maxRunDepth`). A binding that
calls an operand takes it with `fnArg`.

**A stage reads a node a bounded number of times.** Every slow compile was
one node read once per level of something around it. The emission keeps the
text of every node for the whole compile (`memo` in `_emit.ts`), so an emitter
may ask for an operand twice and pay once; the checker, the transform and the
emission count their visits against the distinct nodes they visited (`Work`,
`src/work.ts`) and refuse past a multiple. So: do not make a new node each
time one is asked for (cache it per node, as `asRaised` does), or the count
sees a node it never saw; a loop inside one visit whose length the program
chooses (the members of a union, the fields of a record, the names of a type)
calls `spend` (`src/work.ts`) per item, and is held to the nodes as visits are; and a table kept per value (`exportedTypes` in
`modules.ts`) is how a pass over many uses of one thing
stays linear. `walk-once.unit.test.ts` holds the shapes. A `Map` or a `Set` is
not constant time on long keys: V8 hashes a string of more than 16,383
characters to its length, so a table keyed on a text the compiler builds (a
type, a message) is keyed on its number instead (`TextNumbers`,
`src/lookup.ts`). A name bound again is not a level more: `Scope.again`.

**A limit of the compiler is an option, with a default made for an expression
a person wrote.** `src/limits.ts` is the list: the length of a source, the
depth, the values of an AST, the length of the output, the modules, the depth
of imports, the size of a named type, the reads per node, how deep a `let`, a literal, a
function, a call, a guard or a type is written inside itself and how wide a union is
(`src/nesting.ts`, low on purpose), how wide a union the compiler forms
(`maxInferredUnionMembers`, which `join` in `src/types.ts` refuses past), and the ones the
compiled code meets when it runs (`maxStringLength`, `maxSearchCost`,
`maxValueSize`, `maxValueDepth`, `maxAnswerLength`, `maxRunDepth`), which
are written into the helpers and preludes of the compile (`helpersFor`,
`getPrelude(target, { limits })`). A helper that walks a value to its leaves
takes the walk's count as its last operand and calls `kWalk` / `k_walk` per
value read, and `kDown` / `k_down` per level when it calls itself, undone in
a `finally`: a value built from shared parts is thirty lines of program and a
billion values. Every entry
point takes `limits` and resolves it with `limitsOf`, which refuses a name
that is not a limit. A new bound that can refuse a program is a field there,
with a default that errs on the small side, a refusal that names it
(`raise`), and its three cases in `limits.unit.test.ts`: the default refuses,
lowered refuses sooner, raised accepts. Do not write it as a constant beside
the code that needs it. A test that compiles a very large program on purpose
says so with `LARGE` (`test/support/large.ts`).

**When you add a recursive walk over the AST or IR in `src/`**: make it
iterative or depth-bounded. The per-node depth guard (100) does not protect a
walk launched from the outermost node over the whole structure, and a stack
overflow in the compiler is a compile-host DoS that the security page promises
cannot happen.

**Red-first applies, harder.** A security fix needs the assertion seen red on
every affected target, and which targets were green matters: a bug present on
one target and absent on another *is* the finding — it means the emissions have
diverged. Verifying by hand in a scratch script and moving on is how it comes
back.

### The emitted-grammar gate

**CRITICAL** the shape of the emitted code is enforced by the build, not by
review. Elo's output is a tiny sub-grammar of each target, written down in:

* `test/support/emitted-js-grammar.ts` — the rules, the two allowlists
  (`ALLOWED_GLOBALS`, `ALLOWED_PROPERTIES`) and the index predicate
* `test/unit/emitted-grammar.unit.test.ts` — every `.expected.js`, plus the
  gate's own tests
* `test/integration/emitted-grammar.integration.test.ts` — every fixture line
  in all four compile modes, **including with the checker's types**, which selects
  different emitters
* `test/acceptance/gate-ruby.rb` (Ripper) and `gate-python.py` (`ast`), run by
  `gate-grammar.sh` from `test-all.sh`, in both the plain and `ELO_OPTIMIZE`
  passes

JavaScript, Ruby and Python are gated. SQL needs no gate: its compiler cannot
write SQL outside `src/compilers/sql-code.ts` (see the security invariants), and
`sql-replay.unit.test.ts` replays every past SQL security bug against that.
`emission-replay.unit.test.ts` does the same for the three other targets, and
lists the reports that constructors do not stop with what does. A new report
goes in one of the two lists. The
SQL prelude, which the constructors do not cover, is enumerated in
`sql-prelude-consistency.unit.test.ts`.

If your change makes one of these fail, the emitter is the suspect, not the
gate. The allowlists are lists someone edits **on purpose**, like
`public-surface.unit.test.ts`: adding a name is a decision about what the
emitted language may reach, and the failure is the review. Do not widen one to
make a test pass without saying why in the same commit.

**The gates exempt the prelude helpers**, because helpers are where the
guarded reads and the `defineProperty` writes live. That exemption is the
harness's biggest blind spot — six of the security issues fixed since 1.0 are
inside one — so `test/unit/helper-region.unit.test.ts` holds the JavaScript
helpers to one rule: **only the kernel reads or writes by a runtime key** —
`kOwn` (a field, through `kMember` where the value may not be a record), `pSet` (a keyed write), `kAt` (an element), and
`kFlagged` / `kInherits`, called with a name written in source. Every other
helper indexes by a number written in its source or a loop counter, and calls
the kernel for the rest. What a helper may reach is a list on the three targets:
the globals of JavaScript in the same test, and every method, function,
constant, attribute and module in `test/acceptance/gate-helpers.rb` and
`gate-helpers.py`. Do not give a new helper its own `o[k]` with a reason
why it is safe: a reason is what was wrong six times.

**What the reports kept finding by hand is enumerated**, so that a variation
fails the build before it is a report:

* `test/acceptance/test-matrix.sh` — every function and operator on every kind
  of value, on JavaScript, Ruby and Python: a value or an Elo failure, never a
  host error; the same on the three; of the declared type. `OPEN` (empty today) in
  `matrix/compare.js` is a to-do list that fails when an entry is stale.
* `test/acceptance/test-grouping.sh` — every operator inside every operator,
  on each side, on the four targets, against its fully parenthesised form. A
  constructor gives its result a level and reads its operands with `at` or
  `provenAt`: the parentheses of an operand are never the caller's to write,
  a new operator is enumerated from the target's list, and a new unary form
  goes in `grouping/generate.js`.
* `test/acceptance/sql-refusals.elo` — what PostgreSQL must refuse.
  `assertFails` is `TRUE` on SQL, so a fixture cannot assert a refusal there:
  write it in this file.
* `test/unit/compile-cost.unit.test.ts` — every function nested in each of its
  operands on every target, and declarations times uses. An emitter may ask
  for an operand's text twice; the walk memoises it. Environments are extended
  with `Scope` (`src/scope.ts`), never copied.

Also machine-checked, in the same spirit: `bounded-primitives.unit.test.ts`
(every path through a bounded operation names its helper or is native with a
reason), `dispatch-coverage.integration.test.ts` (every stdlib implementation
is compiled by some fixture) and the force-dynamic acceptance axis
(`npm run test:acceptance:dynamic`, the mirror of `test:acceptance:optimize`).

The eight properties on `web/src/pages/security.astro` are the specification.
`.claude/tasks/todo/0244-the-matrix-nobody-enumerates.md` is the plan for making
the rest of them machine-checked.

## Test-Driven Development

Elo is developped in TDD. We have three levels of testing :

* `npm run test:unit` : checks the behavior of core and utility functions
* `npm run test:integration` : checks expected compilation output from sources
* `npm run test:acceptance` : checks expected semantics against `ruby`, `node` and `psql`

**CRITICAL** : the three levels of tests MUST be maintained ; all tests MUST PASS at all times.

The tests are organized as follows :

* `test/unit/**/*.ts` are unit tests without dependencies
* `test/fixtures/*` are elo expression files and their expected compilation in the target languages
* `test/integration/**/*.ts` check the compiler and cli, using fixtures
* `test/acceptance/**/*.ts` check the actual execution of generated code, using fixtures

**CRITICAL** when adding acceptance tests, every line of .elo files MUST have be an assert for
testing to be effective.

A fixture is therefore compiled with `eloc --lines`, which reads one expression per line so that
one line of source gives one line of emitted code. That is a **test convention only**: an ordinary
`.elo` file is one program — optional imports, an optional type prelude, then one expression whose
newlines mean nothing. Do not write a multi-line expression in a fixture; put it in an integration
test instead.

A `.elo` file under a `modules/` directory is a module a fixture imports, not a fixture: the
corpus-wide rules (an assert on every line, an expected file per target) are not about it, and its
code is covered inlined into the fixture that imports it.

### Red first

**CRITICAL** : for bug fixes AND for features, the failing test comes FIRST. Write it,
run it, see it fail, and only then write the code that turns it green.

* The test that matters is the **acceptance** one : a `.elo` assertion that executes on
  every target. Unit and integration tests pin the *shape* of the output ; only
  acceptance tests prove the output is *right*.
* **Regenerating fixtures is not a test.** `./scripts/regenerate-fixtures.sh` records
  whatever the compiler currently emits, so a `.expected.*` file can never fail because
  the emission is wrong. It is a snapshot, not an assertion. A fix whose only new
  "coverage" is regenerated fixtures has no coverage at all.
* **Never trust a test that was not seen red.** If the fix landed first, revert it and
  watch the test fail — `git stash push <file>`, or
  `git checkout <commit-before> -- <file>` when the fix is already committed. Report how
  many assertions were red, per target.
* A bug discovered *while* fixing another one gets its own assertion too. Verifying it by
  hand in a scratch script and moving on is how it comes back.

### Testing the dynamic dispatch path

Many Elo defects live where operand types are not statically known, because the compilers
emit different code there. Lambda parameters are typed `any`, which reaches that path
without needing `_` (fixtures run with null input) :

```
assert((let f = fn( x, y ~> x - y ) in f(3, 1)) == 2)   # dynamic : emits k_sub / kSub
assert(3 - 1 == 2)                                      # typed   : emits a bare `-`
```

**CRITICAL** : assert BOTH. The two must agree, and a divergence between them is exactly
the bug class this catches — see `test/fixtures/reference/dynamic-temporal-dispatch.elo`
and `reference/precedence-dynamic.elo`.

### Generating expected fixture files

**CRITICAL**: NEVER generate `.expected.*` files by hand or via `eloc` directly. Always use:

```
./scripts/regenerate-fixtures.sh [fixture-name]   # Regenerate specific fixture
./scripts/regenerate-fixtures.sh                   # Regenerate all fixtures
./scripts/regenerate-fixtures.sh -t js,python sum  # Specific targets only
```

The script builds the compiler, finds `.elo` files recursively under `test/fixtures/`,
and generates matching `.expected.{js,ruby,sql,py}` files with correct flags (`--execute`
for JS, Ruby, and Python). It only regenerates targets for which an expected file already
exists, unless `-t` is used to force specific targets.

## Tasks & agents

The list of tasks can be found in `.claude/tasks/todo` and `.claude/tasks/done`.
Done tasks provide history of my prompts. Todo tasks are the next envisionned
steps.

**CRITICAL**: You can always look the vision ahead in written todo tasks, but we
NEVER implement anything else that the very next step (first todo tasks, by
alphabetic order). Other tasks are informative and may help making future-proof
design decisions. If it leads to unnecessary complexity, we just forget about
them and act as if they were not written at all.

When a tasks involves enhancing the Elo language (typically adding a new construct),
a typical list of things to do is :

- Add acceptance tests (fixtures) that assert the expected behavior, and SEE THEM FAIL
  on every target before writing any implementation
- Add the construct in parser and add unit tests for it
- Adapt the intermediary representation IR if needed, add unit tests if needed
- Extend the compilers for the new construct, under acceptance tests
- Document in README then in Learn, Reference, and Stdlib sections of the website.
  Think about the relevant sections to adapt, to avoid end-user documentation bloat.
- Re-run all the tests, since some consistency tests exist that check the documentation.
- Commit and mark the task done.

When a task is a **bug fix**, the list is :

- Reproduce the bug as a `.elo` assertion in `test/fixtures/`, and SEE IT FAIL on every
  affected target. Say which targets fail and which do not — a bug present on one target
  and absent on another usually means the two emissions have diverged
- Fix it, then watch the same assertion turn green
- Regenerate the fixtures if the emission changed, and read the diff : it shows the
  blast radius of the fix, and an unexpected line in it is a second bug
- Re-run the three levels
- Document it only if it changes documented behaviour
- Commit and mark the task done

**IMPORTANT** If you block on something and are in autonomous mode, adapt the
task with your analysis and questions, move it to `analyzed` and move to the
next task.

**CRITICAL** Commit everytime you have something stable. You should end up having
ONE commit per task. Use `commit --amend` if needed. NEVER have two different tasks
commited together.
