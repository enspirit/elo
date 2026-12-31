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
the targets remain there, and we may live with them. The ones we know are in the
[reference](https://elo-lang.org/reference#differences). What a program can reach
is another matter: it can only compute, and that holds for every program.

### Breaking: the language

What a program answers. A failure of kind `schema` is one on JavaScript, Ruby and
Python; on SQL, PostgreSQL's own typing refuses what it does not take, with its
own error.

- **An operation on a value of unknown type checks its kind.** A field of the
  input or a lambda parameter used to be handed to the target's own operator.
  On JavaScript `null + 1` was `1`, `'x' + 1` was `'x1'` and `sum(['a', 'b'])`
  was `'0ab'`; `true + 1` was `2` there and on Python; elsewhere they raised the
  host's own error. All are now failures of kind `schema`. An operand of a known
  type that the function does not take is refused too, also when another operand
  is of unknown type.
- **Only numbers, strings, dates and durations are ordered**, two of one kind
  at a time. `[2] > [1]` and sorting by a Bool worked on JavaScript and Python.
- **Equality does not coerce.** `1 == '1'` was true on JavaScript, and
  `0 == false` on JavaScript and Python, for values of unknown type. Both are
  false.
- **A condition has one rule**: `null` and `false` are false, every other value
  is true, on JavaScript, Ruby and Python. It holds for `if`, `guard`, `check`, `assert`, a type constraint and
  the operands of `&&`, `||` and `!`. `if _.count then …` on `0`, and
  `if _.name then …` on `''`, change answer on JavaScript and Python. Write
  `_.count > 0`, or `!isEmpty(_.name)`.
- **`&&` and `||` answer a Bool**, no longer one of their operands.
  `_.name || 'none'` answers `true`. Write `_.name | 'none'`.
- **Dividing by zero is a failure**, for `/`, `%`, `0 ^ -1` and a duration.
  `1 / 0` was Infinity on JavaScript and Ruby, and `1 % 0` was NaN on JavaScript.
- **No function can be given itself.** `let o = {f: fn(x ~> x.f(x))} in o.f(o)`
  and `let w = fn(g ~> map([g], g)) in w(w)` called themselves without end. The
  compiler now infers what each function takes, and refuses them.
- **What is called has to be known to be a function of the program**: a lambda, a
  name or a parameter that holds one, a field of a record that holds one, or what
  such a function answers. One taken from a list by its position, `first(fs)(1)`,
  or read from the input, `_.callback(1)`, is not, and no longer compiles. Nor
  does a choice between two functions that call their operands differently or take
  another number of them, or a program that answers a function which calls what
  the host gives it.
- **`assertFails` takes a function**: `assertFails(fn( ~> patch([], .a, 1)))`,
  no longer `assertFails(patch([], .a, 1))`.
- **A function is called with the number of operands it takes.**
  `map(xs, fn(x, y ~> x))` and `let f = fn(x, y ~> x) in f(1)` answered on
  JavaScript and raised the host's own error on Ruby and Python. They no longer
  compile.
- **An object names each attribute once.** `{a: 1, a: 2}` and
  `{a: Int, a: String}` no longer compile.
- **An attribute a type does not name may be absent.** With
  `T = {a: Int, ...: Int}`, `x.b` is `Int|Null`. Write `(x.b | 0) + 1`.
- **A date literal says no timezone.** `D2024-07-01T12:30:00Z`, or one with an
  offset, no longer compiles: JavaScript applied the offset and the others
  ignored it. Drop the `Z`, or write `Datetime('2024-07-01T12:30:00Z')`.
- **Dates are read in the timezone of the program**, by default the one of the
  host. `NOW`, `TODAY` and the period boundaries (`SOW`, `EOM`, …) are read in
  it. `Date(...)`, `Datetime(...)` and the date fields of a schema convert to it
  a value that says a timezone, and leave as it is one that says none. With
  `timezone: 'Europe/Brussels'`, `hour(Datetime('2024-07-01T12:30:00+02:00'))`
  is 12: JavaScript converted to UTC and answered 10, Ruby kept the offset, and
  Python failed.
- **A date is of the years 1 to 9999** on JavaScript, Ruby and Python. A
  duration that takes it further is refused.
- **`String` of a duration is one text** on JavaScript, Ruby and Python:
  `String(PT90M)` is `'PT1H30M'` and `String(P1W)` is `'P7D'`. JavaScript gave
  back the text of the literal, and Ruby a number of seconds.
- **`String` of a Datetime at midnight is its date** on JavaScript too:
  `'D2024-03-01'`, no longer `'D2024-03-01T00:00:00'`.
- **`String` of a whole Float has no `.0`**: `String(10 / 2)` is `'5'`. It was
  `'5.0'` on Ruby and Python.
- **JavaScript counts an emoji as one character**, as the others do, in `length`,
  `substring`, `slice`, `indexOf`, `reverse`, `padStart`, `padEnd`, `split` and
  `replaceAll`: `length('a😀')` was 3 and is 2.
- **An interval that ends before it starts is refused.** JavaScript answered an
  invalid one, and Ruby and Python kept it.
- **`String(null)` is `'null'`** on Ruby and SQL too. It was empty on Ruby and
  NULL on SQL.
- **`String` quotes a field name that is not an identifier**, so that a record
  with one field `a: 1, b` is not written as a record of two.
- **A month is 30 days long on Ruby** where a length is needed, as elsewhere:
  `inDays(P1M)` was 30.436875. `P1Y2M` is added at once: `D2024-02-29 + P1Y2M`
  is 29 April 2025, and was the 28th.
- **A whole number is one a float holds on Ruby and Python**, about 1.8e308 or
  1,024 bits. `2 ^ 2000` no longer computes there. JavaScript still answers
  Infinity.
- **`round`, `floor`, `ceil` and `Int` of Infinity are refused**, and so is a
  duration multiplied by it.
- **Type selectors read one grammar.** `Datetime`, `Date`, `Int`, `Float`,
  `Bool` and `Duration` accept the same strings on every target, and refuse what
  one target's parser would read: `Datetime('2024')` answered on JavaScript,
  `Int('1_0')` on Ruby and Python, `Float('NaN')` on Python, and
  `Duration('P1.5D')` on JavaScript and Ruby. A number in a duration has 15
  digits at most.
- **`|> Int` refuses a whole number no float holds.**
- **`split` keeps trailing empty strings** on Ruby, as elsewhere.
- **`typeOf` of an interval is `'Interval'`.** It was `'Tuple'` on JavaScript and
  Ruby, and `'Unknown'` on Python.
- **`chr` refuses a number that is not a code point.**
- **A field of `extract` may hold a line break**, and each separator is found at
  its first occurrence after the one before. `extract('Name: A\nB', 'Name: {{name}}')`
  gives `'A\nB'`. JavaScript and Python gave null, and Ruby `'A'`.
- **JavaScript: a path segment that is no name and no index reads nothing**, as
  elsewhere. `fetch(x, [['a']])` read the field `a`.

### Breaking: options of `eloc` and of the API

- **`--input-type T` checks and converts the input**, once, before the program
  runs, exactly as `_ |> T` does, on JavaScript, Ruby and Python. It was a
  promise nothing validated. As with any schema, a field the type does not name
  is refused: write `{price: Int, ...}` for an input that has more.
- **`--input-type T` types the program strictly.** A program that can go wrong
  on an input of that type is refused.
- **`--trust-input` leaves the check out**, for data that is of its type
  already, converted values included. On other data the compiled code has no
  defined behaviour.
- **`--strict` and `--optimize` are gone.** `--input-type` does what both did. A
  host that gives one is told so, in the API too.
- **`--typecheck` is short for `--input-type Any`**: the program is typed
  strictly and reads its input itself.
- **Both are options of `compile()` and of the four `compileTo…` functions**,
  as `inputType` and `trustInput`. `compile()` ignored `inputType` in silence. A
  refused program throws a `TypecheckError` with its `diagnostics`.
- **A program refused by its types is not printed.** `eloc` wrote the code all
  the same, and only its exit code said no.
- **`--strip-guards` needs `--trust-input`.**
- **`eloc` and `elo` refuse an option they do not know**, which they ignored.
- **`ELO_MAX_STRING_LENGTH` is gone.** Pass `limits: { maxStringLength }` or
  `--limit maxStringLength=…`.

**Strict typing** is what `--typecheck --strict` was, and now keeps its promise.
Of 9,780 random programs over a declared input, run on JavaScript, none that it
accepts fails; 1,454 did before. It checks a function with the arguments of each call; keeps the
types of every branch; follows a written path in `fetch` and `patch`; combines
fields in `merge`; checks comparisons, `&&`, `||` and list elements; and lets
nothing of unknown type pass in silence. It says when a result can be null
(`first`, `last`, `at`, `find`, `indexOf`, `avg`, `extract`, `min` and `max` of a
list), so `first(xs) + 1` is refused and `(first(xs) | 0) + 1` is accepted. A
null test is followed through `!`, `&&` and `||`, and does not apply to a name
that is bound again. An empty list is a list of any type, so the accumulator of
`reduce(xs, [], …)` and the other branch of an `if` keep the type of what they
hold.

### Breaking: what a host gives and receives

- **A date of the host with an offset is refused where nothing converted it**,
  on JavaScript, Ruby and Python: `hour(_.at)` answered the hour of whichever
  timezone the value was in. Write `hour(Datetime(_.at))`, or declare the type of
  the input. `_ in SOW ... EOW` on a `DateTime.now()` becomes
  `Datetime(_) in SOW ... EOW`. An offset of zero is accepted.
- **A Datetime in the answer is an instant** in the timezone of the program:
  12:30 is 12:30+02:00 in Brussels in July. Python hosts receive aware datetimes,
  and SQL answers a `timestamptz`. A Date stays one on Ruby and SQL. An answer
  given to another program has to be coerced there, as any date of a host. An
  hour the clocks repeat is the second one, and one they skip the one after. On
  SQL this holds for a Datetime whose type is known, alone or in a record or list
  written in the program.
- **Ruby: `NOW` and `TODAY` follow `Time.zone`** where Rails sets it, and no
  longer the machine.
- **A decimal of the host is a Float.** A `Decimal` on Python and a `BigDecimal`
  on Ruby, which a database driver gives for a numeric column, compute and
  compare as the float they are. Most operations on one failed on Python, and
  they computed exactly on Ruby.
- **An answer that is a function has to be known to be one.** One inside a record
  or a list is refused, and so is one in a single branch, `if c then fn(x ~> x)
  else 3`, one read from a list, or a function of the host handed back, `_.f`. An
  answer that is plainly a function is unchanged.
- **The preludes of Python and SQL have to be installed again**, made with the
  limits you compile with.

### Breaking: limits

Every bound of the compiler, and those the compiled code meets when it runs, is
now one `limits` option, taken by `compile`, `parse`, `loadProgram`, `typecheck`
and every `compileTo…`, and `--limit <name>=<number>` on `eloc` and `elo`.
`getPrelude(target, { limits })` and `eloc --prelude-only --limit …` make the
preludes with them. A refusal names the limit it met.

| Limit | Default | In 1.3 | What it bounds |
| --- | --- | --- | --- |
| `maxSourceLength` | 100,000 | none | characters of a source |
| `maxDepth` | 100 | 100 | nesting of an expression |
| `maxAstValues` | 100,000 | 1,000,000 | values of an AST |
| `maxOutputLength` | 1,000,000 | 10,000,000 | characters of compiled code |
| `maxModules` | 50 | 200 | modules of a program |
| `maxImportDepth` | 8 | 32 | depth of imports |
| `maxTypeSize` | 10,000 | none | types a named type stands for, written out |
| `maxWorkPerNode` | 16 | none | times a stage reads each part, on average |
| `maxLetDepth` | 8 | none | `let` inside `let` |
| `maxLiteralDepth` | 8 | none | records and lists inside one another |
| `maxLambdaDepth` | 4 | none | functions inside one another |
| `maxCallDepth` | 256 | none | calls inside one another |
| `maxGuardDepth` | 8 | none | guards and checks inside one another |
| `maxTypeDepth` | 8 | none | types inside one another |
| `maxUnionMembers` | 8 | none | types one union names |
| `maxInferredUnionMembers` | 32 | none | members of a union the compiler forms |
| `maxStringLength` | 1,000,000 | 10,000,000 | at run time: characters or elements one operation builds |
| `maxSearchCost` | 100,000,000 | none | at run time: length of a text times that of what is searched |
| `maxValueSize` | 1,000,000 | none | at run time: values one operation reads, and values of the answer |
| `maxValueDepth` | 100 | none | at run time: levels of a value that is walked, of the path of a `patch`, and of the answer |
| `maxAnswerLength` | 10,000,000 | none | at run time: characters in the answer |
| `maxRunDepth` | 100 | none | at run time: functions running one inside another |

- **`maxStringLength` now holds for whatever builds**: `+` on two strings or two
  lists, `concat`, `replace`, `replaceAll`, `join`, `flat` and `String`, as repeat
  and pad did. It is not a limit on the strings a program is given.
- **`maxValueSize`, `maxValueDepth` and `maxAnswerLength`** hold on JavaScript,
  Ruby and Python: `let b = [a, a], c = [b, b], …` makes in thirty lines a value
  that is a billion values to walk or to write out.
- A host that needs the old run-time and output bounds compiles with
  `limits: { maxStringLength: 10_000_000, maxOutputLength: 10_000_000 }`.

### Breaking: SQL

- **The SQL target is not for untrusted programs.** A query runs inside the
  database server, PostgreSQL has no memory ceiling per query, and a backend
  killed for memory drops every connection of the server. The security page, the
  running-safely guide and the README say so. The hardening of the target stays,
  for programs a host does trust.
- **Install the prelude again**: `eloc --prelude-only -t sql | psql …`.
- **A field of the input is a text unless its type is declared.** It is read from
  the JSON form of `$1`, for every name and however `$1` is bound. PostgreSQL read
  `$1.name` as the function call `name($1)` where there is no such column, so that
  `_.ts_stat` ran the input as a query (reported by 0xYoung). `_.price * 2` on a
  row is now refused by PostgreSQL: write `Float(_.price) * 2`, or declare the
  type of the input.
- **Two fields of unknown type are not ordered.** `_.id < _.price` would compare
  `'10'` with `'9.5'` as texts. `<`, `>`, `<=`, `>=`, `min`, `max` and `sort` of
  two such fields no longer compile.
- **A declared input can be a row or jsonb**, and its list fields are lists:
  with `--input-type '{tags: [String]}'`, `length(_.tags)` works on both. Without
  the declaration it no longer does. The input is not checked on entry on this
  target: the type says what each field is read as.
- **Comparing to `null` works.** `x == null` compiled to `x = NULL`, which is never
  true. `x != 'a'` and `!(x == 'a')` hold when `x` is null, as on the other
  targets, so a filter keeps rows it used to drop.
- **A failed `assert` is an error, and the connection stays open.** It ended its
  own session.
- **A free name is always a column.** `current_user`, `current_date` and the like
  are quoted, so they are columns of the data. System columns (`ctid`, `xmin`,
  …) are refused.
- **A name longer than PostgreSQL keeps is refused**: over 61 characters for a
  bound name, 63 for a free one. PostgreSQL cut it in silence, and two names
  became one.
- **`Bool(...)` of anything but `'true'` and `'false'` raises**, where it answered
  NULL.
- **A `timestamptz` column is converted to the timezone of the program**, no
  longer read in the one of the session when another is given.

### Added

- **A function can call the functions it is given**, with nothing to declare:
  `let sumBy = fn(xs, get ~> reduce(xs, 0, fn(acc, x ~> acc + get(x)))) in …`,
  `fn(p, q ~> fn(x ~> p(x) && q(x)))` and `twice(twice)` compile. 1.3 took such a
  function only to hand it to `map` and the like, or in a record.
- **A list may hold functions, or records that hold some**, which take the same
  operands. The function given to `map`, `filter`, `any`, `all`, `find`, `sortBy`
  or `reduce` can call them: `filter(rules, fn(r ~> !r.holds(v)))`.
- **`-` between a Datetime and a Date answers a Duration**, either way round. It
  was refused where the types of both were known.
- **`--timezone` and the option `timezone`**: the name of a timezone in the IANA
  database, such as `Europe/Brussels`. The default is the timezone of the host:
  Luxon's default, `Time.zone` or else the machine's on Ruby, the machine's on
  Python, the session's on SQL. An abbreviation hosts read differently, such as
  `BST`, is refused.
- **`--trust-input`** and **`--limit`**, described above. `DEFAULT_LIMITS`,
  `Limits`, `InputOptions` and `TypecheckError` are exported.
- **SQL: the host can say what its columns are.** `compileToSQL(ast, { columns:
  ['price', 'title'] })`, or `eloc -t sql --columns price,title`, refuses any
  other name the program does not bind. PostgreSQL reads the name of a table as
  its whole row.
- **JavaScript: `Datetime(...)`, `Date(...)` and the date fields of a schema take
  a native `Date`**, as they take a Luxon `DateTime`.
- **`-P1M` compiles**: the opposite of a duration.
- **Ruby and Python: a field of type `Duration` takes an interval**, as
  `Duration(i)` does.

### Changed

- **Schemas are faster**: 200,000 records of two numbers are read in 170 ms
  instead of 590 on Ruby, 125 instead of 305 on Python and 45 instead of 75 on
  JavaScript. Records with dates, unions and constraints gain less.
- **A message quotes at most 100 characters of a string.** A type written in a
  message of the checker stops at 50 names, and a field name at 60 characters.
- Compiled Ruby that uses no date or duration runs without ActiveSupport, and
  compiled JavaScript that uses none runs without luxon.
- A selector's failure has the kind `schema` and the path `.` on Ruby and Python
  too, where `Float`, `Bool`, `Duration` and `Data` raised an error without a kind.
- `avg`, and a conditional with branches of different types, no longer take the
  type of one case for the type of all.

### Fixed

- **An operand that is itself an operation keeps its parentheses.**
  `isNull(true || false)` was true on Python and wrong on SQL, and `7 % (2 * 3)`
  was 3 on Ruby, Python and SQL when 7 is a name.
- **A datetime literal keeps its fraction of a second.**
  `D2024-07-01T12:30:15.250` failed on Python and lost the fraction on SQL.
- **JavaScript:**
  - a date, a duration or an interval is not a record: a schema read one as a
    record of the names Luxon uses inside, all null;
  - `unique` keeps `'1'` beside `1`, and looks a long text up by all its
    characters;
  - `round(x, 400)` is `x`, where it was NaN. Ruby and Python raised.
- **Ruby:**
  - a duration keeps its fraction of a second: `PT1H / 7` lost it, and a date
    plus `P1D * 1.5` lost its hours;
  - the time between two datetimes keeps its milliseconds;
  - `D2024-01-15 + Duration(i)` with an interval of 31 days answered 15 February
    at 13:30;
  - `start` and `end` of an interval between two dates answer a Datetime, on
    which `hour` works;
  - `D2024-01-15 + PT2H`, and `String` of a datetime, no longer depend on the
    timezone of the machine;
  - a Duration is not a Float: `P2D |> F` answered two days;
  - `Float('1.e2')` is 100, and `String(.a)` answers;
  - a program too deep for the stack of a Fiber is an Elo error, and not a
    `SystemStackError`.
- **Python:**
  - `Datetime` takes a string with an offset, and a `datetime.date` of the host
    is a Date;
  - `assertFails(f)` calls `f` when `f` is a name bound to a function: it answered
    that nothing had failed;
  - `sortBy` takes a path, `join` takes numbers, and `flat` of a `let` is valid
    Python;
  - `sum` of many lists or texts costs what its answer says, not its square;
  - `Data('NaN')` is refused, and `String` of a date before the year 1000 has the
    four digits of its year.
- **SQL:**
  - `endsWith` used `LIKE`, so `endsWith(email, '%')` was true for every string;
  - `padStart` and `padEnd` never cut the text;
  - `fail` in a branch keeps the type of the other branch, and compiles in a
    `let` and after `|`;
  - a name bound to the input reads a row too (`let x = _ in x.price`);
  - the time between a date and a date moved by hours was refused;
  - `Int` of a Float truncates, and `Datetime` no longer drops an offset;
  - `String` of dates and durations, `slice` with a negative bound, `substring`
    with a negative count, `join` of Bools and nulls, `replaceAll` of an empty text
    and `round(x, n)` answer as on the other targets;
  - an interval that ends where it starts keeps its bounds, and one built from a
    record compiles.
- An empty string repeated more times than the host can count raised an error of
  the host on Ruby and Python.
- A number used as a receiver is parenthesised on JavaScript and Python, and a
  negative number under a cast on SQL.

### Security

- **No target is written as text any more.** The four compilers build their
  output with the constructors of `src/compilers/*-code.ts`: closed lists of
  functions, methods, operators and names, and one writer of string literals per
  target. A string from a program, or from an AST built by hand, can enter the
  output only as a string literal or a validated name.
- **A native operation on a value of unknown kind does not compile**, in Elo's own
  source: a binding can no longer forget the check. A type chooses the
  implementation and is not taken as proof, so a field, the input or a lambda
  parameter is held to its type when the program runs.
- **Compile cost follows the size of the program.** Nested `patch()` on SQL
  (reported by 0xYoung), `last()`, `fail(...)` in a branch, imported types and
  other shapes took seconds or minutes for a few hundred characters. Each stage
  counts what it reads, and refuses a program past `maxWorkPerNode`.
- **One call into the host is bounded.** A search, a repeated text, a walk of a
  value or a union that tries thousands of alternatives could run for minutes
  where no timeout could interrupt it. `extract` reads its text in one pass, and
  `Float` of a long text costs what its length says.
- **The JavaScript helpers read and write by key in three places only.**
- **A JavaScript string cannot close a script element**: `<`, `>`, U+2028 and
  U+2029 are escaped in every literal.
- **`inputType` given as an AST is checked to be a type.**
- **An imported type is checked by the names of its own module.** An import of a
  function called `abs` changed what `Int(i | abs(i) == i)`, imported from another
  module, checked. A condition that calls a function its module imports, or names
  another of its types, now compiles where the type is imported.
- **The reference sandboxes hold what they promise.** The answer crosses to the
  host as JSON of at most 10,000,000 characters, and Ruby no longer rebuilds it
  with `Marshal`. The Node worker refuses to run without its heap cap, the Ruby
  child does not run the host's `at_exit` handlers, and a program sees none of the
  host's environment variables.

### Tests

- **Every function on every kind of value** (`test-matrix.sh`): the same answer
  on JavaScript, Ruby and Python, or an Elo failure, whatever is known of the
  types. 110 of its first 123 calls failed on 1.3.0.
- **Every operator inside every operator** on the four targets
  (`test-grouping.sh`), **every function nested in each of its operands**
  (`compile-cost.unit.test.ts`), and **three timezones of the machine**
  (`test-timezone.js`).
- **54 past reports are replayed** against the constructors
  (`emission-replay.unit.test.ts`, `sql-replay.unit.test.ts`), with a list of the
  20 that this does not stop and of what does.
- `sql-refusals.elo` holds what PostgreSQL must refuse.

## [1.3.0] - 2026-12-28

Security fixes from the advisories triaged after 1.2.5, with two new stdlib
functions contributed by Simon Mulquin. Each fix got a red-first test, seen
failing on every affected target before the fix.

### Added

- **32-bit integer functions**: `u32`, `xor32`, `and32`, `or32`, `shl32`,
  `shr32` and `mul32`. Operands are taken modulo 2^32 and results are in
  [0, 2^32), with the same bits on JavaScript, Ruby, Python and SQL, so a
  seeded hash or generator written in Elo gives the same output in a browser,
  on a server and in the database. Until now a portable hash had to be built
  on `%`: a real one (Bricks' `bricks/noise` `hash2`) takes about 620 ns per
  call in JavaScript, and the same shape written with these functions about
  31 ns, compiled and called the same way. JavaScript,
  Ruby and Python go through prelude helpers on every path, which refuse a
  Float, a String or a Bool (Ruby's `^` and Python's `&` would accept a
  Bool); SQL emits `bigint` operators inline, and `numeric` for the product.
  New fixtures `bits32` and `bits32-dynamic`.

- **`sqrt` and `PI`.** `sqrt` is correctly rounded on every target (IEEE 754
  requires it, and V8, CPython, Ruby and PostgreSQL's double `SQRT` provide
  it), so `sqrt(2)` is 1.4142135623730951 everywhere; a negative number is
  refused, where JavaScript's `Math.sqrt` would answer NaN. `PI` is the Float
  literal 3.141592653589793. The other elementary functions (`sin`, `cos`,
  `exp`, `log`, `atan2`) are left out on purpose: engines and C libraries
  differ in their last bits. New fixtures `sqrt` and `sqrt-dynamic`.

### Fixed

- **SQL integer arithmetic past 2^31.** PostgreSQL types an integer literal
  that fits in 32 bits as `integer` and raises "integer out of range" when a
  sum, difference or product leaves that range, where JavaScript is exact up
  to 2^53 and Ruby and Python have arbitrary precision. `+`, `-` and `*` on two
  Ints now widen the left operand to `bigint`.
- **SQL `^` with a decimal base.** A decimal literal is `numeric` in
  PostgreSQL, so `2 ^ 0.5` ran POWER(numeric, numeric) and answered
  1.4142135623730950 where the other targets answer the double
  1.4142135623730951. The base is now cast to `double precision`.
- **JavaScript `%` on Floats with a tiny remainder.** `kMod` floored with
  `((l % r) + r) % r`, which rounds twice: `-1e-20 % -1` was -0 and
  `-1e-20 % 1` was 0, where Ruby and Python answer -1e-20 and 1.0. It now
  floors the way they do (add the divisor once when the signs differ), with one
  division instead of two. On 100,000 random pairs the old helper disagreed
  with Python's `%` on 17,928 and the new one on none. New fixture
  `modulo-float`.

New fixtures `numeric-portability` and `numeric-portability-dynamic` pin
floored modulo near 2^53, integer products past 2^31 and fractional powers on
every target.

### Security

- **Applying a value that is not a function, reported by Reyyan Ahmed.** Calling a value that turns out
  not to be a function raised the host's own error on JavaScript, Python and
  Ruby (a `TypeError` or a `NoMethodError`) instead of an Elo failure. Every
  application now goes through a guard that raises a `schema` failure, which
  the failure harness checks on all three targets.

- **Array repeat on the Ruby dynamic path, reported by Atsushi Sada.** A `*` whose operands are not
  statically typed repeated a list on Ruby, where JavaScript and Python refuse
  it with "Array multiplication is not supported". Ruby now refuses it too. A
  statically typed `[1] * 2` was already a compile error on every target.

- **`String` of a list or record on Ruby, reported by Reyyan Ahmed.** Text inside a
  list or record was escaped with a replacement that Ruby reads as back-references,
  so a quote came out wrong and a backslash was not escaped. The text is now escaped
  with a block, and the output matches the other targets.

- **Inherited property names as type names, reported by Mustafa Raed.** A
  programmatic AST could name a type `constructor` (or another inherited
  JavaScript property). The type-parser emitters looked the name up in a plain
  object and got Object's constructor: JavaScript and Ruby failed with a native
  `TypeError`, and Python wrote JavaScript text into its output. A type name must
  now start with an uppercase letter, as the parser requires, and the parser
  lookups read own keys only.

- **Parser time on nested bindings with a non-keyword body, reported by Dirga Busri.**
  A range membership speculation after `in` was only skipped for the keyword
  starts `let`, `guard` and `check`. A body starting with `(`, `[`, `if` or `-`
  was parsed twice at every nesting level, so a few dozen levels took minutes.
  The parser now remembers the positions where a speculation failed, so each
  body is speculated once.

- **Compile time on many type definitions sharing one name, reported by Dirga Busri.**
  Each definition searched for an unused name from `__2` upward, so N definitions
  with one name cost about N² checks: 20,000 of them took about 12 seconds. The
  search now resumes from the last suffix it handed out for that name, so the
  compile is linear. Emitted names stay unique; a name freed by a closed scope is
  not reused, so a name can differ from before in that rare case.

- **Compile time on a union of many distinct record types, reported by Dirga Busri.**
  Combining the members of a union compared each one with every member kept
  so far, so a union of 20,000 distinct records took about 10 seconds. Members
  are now deduplicated by a canonical key, which is linear. The result is the
  same: two members collapse exactly when they are structurally equal.

- **Compile time on a type that reuses an earlier type twice, reported by Sorey Evm.**
  A definition that names an earlier one twice made the checker and the
  transform walk the whole type as a tree, doubling the work at every level:
  23 levels took several seconds. Each type is now numbered once, so shared
  types cost once. The result is unchanged.

- **A sign in front of a sign in SQL and JavaScript, reported by nonbangkok.**
  `- -1` was emitted as `--1`. In SQL `--` starts a comment, which removed the
  rest of the host's line; in JavaScript it was a syntax error or a decrement.
  An operand that starts with the same sign is now parenthesised. A positive
  sign on a typed number is emitted as the number itself on Python, as the
  untyped path already did.

- **Ruby code execution through a data path passed as a function, reported by Reyyan Ahmed.**
  The Ruby list functions passed their function argument with `&`. A data path
  is a Symbol there, and `&` turned it into a method call, so an expression could
  call a Ruby method of the host's objects.
  Each function argument now goes through `k_proc`, which accepts only a
  function and raises an Elo error for anything else. JavaScript and Python refuse
  a non-function block the same way, as a `schema` failure, where they raised a
  native error.

- **Record equality on inherited key names, reported by Reyyan Ahmed.**
  On JavaScript, `==` between records checked `key in` the other record, which
  also finds inherited names. An input with an own `__proto__` key was equal to
  `{}`, so a check against a record could be passed by an input that lacked the
  field. Keys are now read as own keys only.

- **`concat` changed the caller's string on Ruby, reported by Reyyan Ahmed.**
  Ruby's `String#concat` appends in place, so `concat(s, 'X')` left the caller's
  own `s` changed. It now builds a new string and leaves its operand alone.

- **Ordering a missing field on JavaScript, reported by Reyyan Ahmed.** `>=` and the
  other ordering operators read an absent field as `null` and counted it as 0, so
  `guard _.score >= 0` passed when `score` was missing. An ordering with an absent
  value is now a `schema` failure, as on Ruby and Python. Typed comparisons are
  unchanged. This is a change for programs that relied on the old answer: test
  for a missing value first, with `isNull`, where a missing field is expected.

- **`length` of a library object on JavaScript, reported by Reyyan Ahmed.** An untyped
  `length` read `.length` on whatever it was given, so an interval returned a
  library method. It now counts a text or a list and raises a `schema` failure for
  anything else, including an absent value. A program that measured a value that
  may be missing should test it with `isNull` first.

- **A field read on a value that is not a row, in SQL, reported by Sorey Evm.** `x.name`
  was emitted unchanged, and PostgreSQL reads that as a function call `name(x)`
  whenever `x` has no such column. A field read on a text value ran the text as
  a query through `ts_stat`, and `lo_create` wrote a large object. A read from
  the input row stays a column reference; any other field read answers from the
  value's JSON form, and calls no function. A field of a column of the input
  (`_.person.age`) is refused at compile time on PostgreSQL unless the input
  type is declared and the program is compiled with `--optimize`, which reads it
  from the JSON document. Programs that read such a field without a declared
  type no longer compile to SQL.
  A field read on a value of unknown type is read from its JSON form, which is
  text. Arithmetic or a comparison with a number on such a read fails in
  PostgreSQL; a field whose type is known keeps that type.

- **Compile time and output size on nested calls, reported by Sorey Evm.** A nested member
  read, `replace`, `slice` and `substring` wrote an operand more than once. Each
  level doubled the compiled text, so a few dozen levels took minutes, or ran out
  of memory, in the compiler. Each operand is now written once. The output is
  unchanged. Code longer than 10,000,000 characters is now refused with an Elo
  error, so a program that compiled to more than that no longer compiles.

### Changed

- **A Float is a double in SQL too.** PostgreSQL read a decimal literal such
  as `0.1` as an exact `numeric`, so `0.1 + 0.2 == 0.3` was true in SQL and
  false on the other three targets, while a Float column was already
  `double precision`. A Float literal is now emitted as
  `0.1::double precision`.
- **`%` with a Float operand in SQL** calls the new prelude helper `elo_mod`,
  since PostgreSQL has no `%` on doubles. It computes Python's floored
  remainder exactly; on 20,000 random pairs it agrees with Python on all of
  them. An operand of unknown type keeps the inline form, which is right for
  integers. New fixture `float-portability`.

### Before you upgrade

**If you run Elo on PostgreSQL, reinstall the SQL prelude** (`eloc
--prelude-only -t sql | psql "$DATABASE_URL"`): Float `%` calls `elo_mod`,
which an older prelude lacks.

The emitted SQL changes shape: `a + b` on Ints is `CAST(a AS bigint) + b`, and
`a ^ b` is `POWER(CAST(a AS double precision), b)`. An Int sum, difference or
product is now `bigint` in the result set rather than `integer`.

Decimal arithmetic in SQL now rounds as it does on the other targets: an
expression comparing a computed decimal to an exact one, like
`0.1 + 0.2 == 0.3`, changes from true to false. A list of numbers is
`double precision[]` rather than `numeric[]`. The emitted SQL changes shape
accordingly.

## [1.2.5] - 2026-12-04

Security fixes for the advisories triaged after 1.2.4. Each got a red-first
test, seen failing on every affected target before the fix.

### Before you upgrade

Nothing to reinstall, and no source-level change. The emitted code does
change shape: every `let` binding and lambda parameter is now emitted as
`v_<name>` on every target. Code that compares generated output textually will
see the difference.

### Security

- **Keyword binding names (GHSA-pr53), reported by manus-use.** A `let` or lambda name that is a
  keyword in the target (`class`, `def`, `end`, `select`...) was emitted
  verbatim: `const class = 1` reached `new Function` as an uncaught
  `SyntaxError`. Every bound name is now `v_` followed by the Elo name, with no
  per-target word list.

- **Callable constraint labels and extract templates (GHSA-3j7r), reported by Torch4084.** Label and
  template emitters called string methods and `JSON.stringify` on values taken
  from the AST without a type check, so a programmatic AST carrying objects
  with those methods ran them inside the compiler. A label must now be a string
  or absent, and an extract template must be a string.

- **Ruby and Python exponent cost in `round` (GHSA-65cf), reported by axelixy.** `round(x, n)`
  computed the integer power `10 ** n` with no bound, so a 24-character
  expression could demand about 10^9 digits. Both now use a float power, as the
  JavaScript helper already did.

- **Signature generalization blow-up (GHSA-g6vp), reported by axelixy.** Lookup enumerated every
  subset of a call's argument types, 2^N, so a 46-character source with a
  22-argument call took about 8.5 seconds. Lookup now stops at
  `MAX_SIGNATURE_ARITY` (8), and registration refuses wider signatures. No
  registered signature is that wide.

- **Parser stack overflow (GHSA-76c4), reported by axelixy.** The lambda sugar `x ~> body` and let
  binding values were parsed outside the depth guard, so about 400 arrows or
  1000 nested lets exhausted the native stack and crashed the compiler with an
  uncaught `RangeError`. Both now count against the guard, and deep nesting
  raises the Elo depth error.

### Known limitations

- **A bound name can capture a free SQL column named `v_<name>`.** SQL treats
  an unbound name as a column of the data, and the `v_` prefix now applies to
  let bindings, so `let x = 1 in v_x` on SQL reads the let alias (`1`) rather
  than the column `v_x`. JavaScript rejects the same expression as an undefined
  variable. Not fixed in this release.

## [1.2.4] - 2026-11-08

A second security pass. 1.2.3 fixed six issues; sweeping the compiler for the
*classes* those six belonged to — a value embedded in target syntax without the
target's escaper, a native operator reached on an operand whose type was a
promise rather than a check, a recursive walk with no depth bound — turned up
**eight** more, none of them reported from outside. Each got a red-first test,
seen fail on every affected target, then verified executing on node, ruby,
python and psql.

Half of those eight were found by building the harness rather than by running
it: writing down what the emitted code is *allowed* to contain, and what each
path through a bounded primitive is *allowed* to call, forced the question "why
is this one safe?" to be answered for every cell — and three cells had no
answer. See **Internals** below.

No new construct, no API change. `eloc` gains one diagnostic flag, used by
Elo's own suite.

### Before you upgrade

Nothing to reinstall: the SQL prelude is untouched, and the JavaScript, Ruby
and Python helpers travel with the emitted code. Four expressions that used to
answer now raise, on purpose:

- an exponentiation whose result would exceed `ELO_MAX_STRING_LENGTH` bits
  (default 10,000,000) — `2 ^ 1e9` was `Infinity` on JavaScript and a
  125 MB bignum on Ruby and Python;
- a modulo with a non-numeric operand on the dynamic path — it was `NaN` on
  JavaScript and `sprintf` on Ruby and Python, and it is a type error anyway;
- `at()` with a runtime-supplied index that is not an integer — it now answers
  null instead of reading a host member;
- a `patch` whose array index would exceed `ELO_MAX_STRING_LENGTH` — the cap
  was already there, but nothing asserted it refused anything.

Two expressions that used to answer *wrongly* now answer correctly. `x * n`
with a string `x` on the dynamic path repeats the string on JavaScript, as the
typed path and the other targets already did, instead of returning `NaN`. And a
record type with a `__proto__` key round-trips on JavaScript instead of
silently dropping it.

**If you run Elo on Ruby and bind a type whose name collides with a Ruby
constant**, the emitted name changed: a type name is now a `_t_`-prefixed local
rather than a bare constant. The shape of generated code carries no promise
(see README, *Versioning*), so this is informational — but it is the fix for
the most serious issue in this release, and a host that pattern-matched the
emitted Ruby will see it.

One message changed. A missing record key reported `expected Int, got undefined`
on JavaScript and `got Null` on Ruby and Python; all three now say `Null`, which
is the only one of the two that names something Elo has.

### Security

- **JavaScript sandbox escape through the *typed* `at()` (type confusion).**
  1.2.3 hardened the dynamic `at(any, any)`; the typed `at([Int], Int)` emitter
  still spelled a bare `x[k] ?? null`. That emitter is chosen exactly when the
  checker knows the operand types — which is what `--optimize` arranges. But a
  declared input type is a promise, not a runtime check: under `--input-type`,
  `_.i` compiles to a bare read that returns the raw value uncoerced, so an
  attacker sending `{xs: [], i: 'constructor'}` against an honestly declared
  `{xs: [Int], i: Int}` got the `Array` constructor back — one hop from the
  `Function` constructor, and application is unchecked too. A bare bracket read
  is now emitted only for a compile-time integer literal index; any
  runtime-supplied index goes through `kAt`, which indexes only a real array by
  an integer. JavaScript only: Ruby bounds-checks, Python already routed
  through `kAt`, SQL casts the index to numeric.

- **Ruby code execution through `#` in temporal literals and `extract()`
  templates.** A double-quoted Ruby string interpolates `#{...}`, `#@ivar` and
  `#$global`. Every Ruby string in the emission went through `escapeRubyDQ`,
  which escapes `#` precisely for that reason — except the three temporal
  literals, which used `JSON.stringify`, so a date value carrying `#{...}`
  reached the compiler AST API as `` Date.parse("2024-01-01#{`id`}") `` and ran
  a shell command under the standard prelude. The same hole existed in the
  `extract()` regex escaper: `#{code}` was already dead (the `{` was escaped)
  but `#@ivar` needs no brace, so a template interpolated a host instance
  variable at match time. The temporal emitters now use `escapeRubyDQ` and the
  regex escaper escapes `#`; `\#` matches a literal `#` on every target, so no
  match changes. Ruby only — the other three carry the same value as inert
  data.

- **`__proto__` was not a data key in `deepMerge` (JavaScript).** `{__proto__: x}`
  is an ordinary data property in Elo, and the object-literal emitter, `kFetchObject`
  and `kPatch` all use `Object.defineProperty` to keep it one. `kDeepMerge` did a
  bare `result[key] = …`, which for `__proto__` runs the prototype setter, so
  `deepMerge({a: 1}, JSON.parse('{"__proto__": …}'))` handed back an object whose
  prototype was attacker data. No global `Object.prototype` pollution and Elo could
  not read the value back, but a host receiving the result saw an
  attacker-controlled prototype. Reads now go through `kMember` and the
  `__proto__` write through `defineProperty`, as the other three paths do.

- **Unbounded allocation through native operator overloads on the dynamic
  path.** When an operand type is not statically known — a lambda parameter, an
  untyped `_` — Ruby and Python spelled `*`, `%` and `^` with native operators
  whose String and bignum overloads bypass the `ELO_MAX_STRING_LENGTH` guards
  the typed path enforces. `x * n` on a String ran Ruby's unbounded `String#*`
  (`fn(x ~> x * 1e9)` on `'ab'` allocates gigabytes); `x % n` ran `sprintf`, so
  `'%30000000d' % 1` built a 30 M-char string; and `a ^ b` built an exact
  bignum, so `2 ^ 1e9` was ~125 MB from one literal. Dynamic `String * Int` now
  takes the same bounded repeat as the typed path, modulo refuses a non-numeric
  operand, and exponentiation refuses a result whose bit length would exceed
  the cap — on every target, including the typed path for `^`.

- **Compile-host denial of service through two unbounded checker walks.**
  `pathOf` and `collectNonNullPaths` recursed over the AST with no depth bound,
  and both run on the outermost node over the whole structure, before the
  per-node depth guard (100) can fire. A hostile-depth `_.a.a.a…` member chain
  or `isNotNull(a) and isNotNull(a) and …` condition therefore overflowed the
  native stack with a `RangeError` instead of the controlled "depth exceeded"
  rejection, so `eloc -e '_.a.a…'` crashed the compiler. Both are now iterative,
  and a chain of any length falls through to the existing guard. Well-formed
  programs are unaffected: the same dotted path is built and the same non-null
  paths collected.

- **An Elo type name overwrote a Ruby constant, process-wide.** Elo type names
  are uppercase, and an uppercase bare name in Ruby is a *constant*, not a
  local. The typedef emitter wrote `Integer = ->(v) { … }`, which does not
  create a scoped binding: it rebinds the name for the whole host process,
  with a warning and no error. So `let Integer = Int in …` replaced Ruby's
  `Integer` class — the prelude itself asks `r.is_a?(Integer)`, so the next
  expression to multiply raised `TypeError: class or module required`, and a
  host that used `Hash`, `String` or `File` after evaluating an expression got
  whatever that expression left behind. Reachable from plain source text, no
  AST API needed. A type name now emits a prefixed local. JavaScript scopes
  the same binding in a `const` inside an IIFE and Python in a lambda-local
  walrus, so this was Ruby alone. Found by the emitted-grammar gate work.

- **A `__proto__` schema key was not a data key (JavaScript).** `pSchema` built
  its result with a bare `o[key] = r.value` over keys taken from the schema,
  and `__proto__` is a legal Elo identifier. That assignment runs the
  [[Prototype]] setter: `{__proto__: Int}` silently dropped the key, and
  `{__proto__: {a: Int}}` handed back an object whose prototype was the input's
  data. The matching read, `v[key]`, took the input's prototype rather than its
  own property. Both now go through the same helpers the object-literal
  emitter, `kFetchObject`, `kPatch` and `kDeepMerge` already used. Ruby stores
  the key in a Hash and Python in a dict, so this was JavaScript alone. Found
  by auditing the helper region that the emitted-grammar gate exempts.

- **`extract()` emitted invalid JavaScript for U+2028 / U+2029.** Both are line
  terminators inside a JavaScript regex literal, so a template carrying one
  closed the `/…/` early and the emission was a `SyntaxError` — and under
  `--execute`, or any `compile()`/`formats` path, the output is wrapped in
  `new Function(…)`, so attacker-controlled source crashed the host at parse
  time. Not injection — the closing `/` stays escaped — but it breaks the
  "always emits valid code" contract. Both are now spelled as `\u` escapes,
  which match the same character. JavaScript only; the other three carry them
  as ordinary data.

### Added

- **`eloc --force-dynamic`**, the opposite of `--optimize`: compile as though
  no operand type were known, so every call takes the runtime dispatcher
  instead of a typed operation. The two must answer the same, and a difference
  between them is a bug in Elo — half the sandbox escapes to date have lived in
  an `any` implementation whose typed twin was correct. Elo's own suite now
  runs the whole fixture corpus through both ends of that axis.

### Internals

The security work above is half the release. The other half is the harness that
found it, because "sweep the compiler for this class" is not a thing you can do
twice by hand.

- **The grammar of the emitted code is written down and enforced.** Elo's
  output is a very small sub-grammar of each target, and nothing had ever said
  so. Measured over the 1 364 emitted programs in the fixture corpus, the
  JavaScript outside the prelude helpers reads 54 property names, names 6
  globals, and performs computed member access in exactly two shapes. Those
  lists are now closed, which bans `.constructor`, `.__proto__`, `eval`,
  `Function`, `require` and `process` by *absence* rather than by denylist.
  Ruby is gated the same way through Ripper (no backticks, no host variables,
  no interpolation that is not the compiler's own prose) and Python through
  `ast` — where a closed list of 34 attribute names bans the entire dunder
  escape vocabulary. The gates run over every fixture, in all four compile
  modes, in both the plain and `--optimize` passes.

- **Every path through a bounded primitive is enumerated.** 91 signatures
  across four targets, each either routing through its bounding helper or
  classified as native with a reason. Every allocation bug Elo has had was the
  same sentence — the helper exists and some path did not call it — so the
  table is the machine-checked version of that sentence.

- **The helper region the gates exempt is enumerated too**, since it is where
  six of the thirty issues fixed since 1.0 have lived. Of 53 JavaScript
  helpers, 12 index by a computed key; each now has to say what stops that key
  being `__proto__`, and the claim is checked against the source.

- **Dispatch coverage.** Instrumenting the dispatcher while compiling the
  corpus showed 78 of 314 JavaScript stdlib implementations were never compiled
  by any fixture — so no acceptance run executed them and no gate inspected
  them. Closing the largest group brought that to 50; the rest is a listed
  to-do.

- **Two corpora for the properties a shape cannot show**: 30 hostile shapes ×
  7 compiler stages at depth 50 000 (nothing was red — the 1.1.0/1.1.1/1.2.4
  depth fixes hold), and 19 programs × 13 inputs that lie about their declared
  `--input-type`, asserting that `--optimize` cannot turn a lie about the input
  into a capability.

- **CI.** `deploy-pages.yml` pinned Node 20 while `ci.yml` pinned 22, and the
  Astro 7 upgrade in 1.2.3 made the website need ≥ 22.12.0 — so Pages had been
  failing on a version nobody had thought to change. Both workflows now read a
  single `.nvmrc`.

- **`contrib/` advisories cleared.** Seven `brace-expansion` advisories and one
  in `diff` (codemirror-lang-elo), and one in `minimatch` via `@vscode/vsce`
  (vscode-elo) — all dev-dependency denial-of-service. `mocha` moved to 12;
  `glob` and `minimatch` needed `overrides` because the top-level packages
  still resolve to affected ranges.

### Known limitations

- Two divergences the new force-dynamic axis found are **not** fixed in this
  release, and are listed in `test/acceptance/dynamic-divergences.txt`:
  `String(x)` returns the quoted *display* form on the dynamic path
  (`"'hello'"` rather than `"hello"`), and `fetch(d, p)` with an object path
  raises a host `TypeError` instead of an Elo failure when the path's type is
  not statically known. Both need a lambda to reach — `fn( x ~> String(x) )`.
- `startOf`/`endOf` still answer in the host timezone rather than the value's
  on JavaScript, which is two known acceptance failures and predates this
  release.

## [1.2.3] - 2026-11-07

A security release. Four issues were reported under coordinated disclosure by
Mykhailo Shushman (squ11z1); sweeping the compiler for the same bug classes
turned up two more on targets the reporter had not probed. All six are fixed,
each with a red-first test that was seen fail on every affected target and then
verified executing on node, ruby, python and psql. No new construct; the public
API is unchanged; no program that was already correct changes its answer.

### Before you upgrade

**If you run Elo on PostgreSQL, reinstall the SQL prelude.** This release adds
three `elo_*` helpers — `elo_repeat`, `elo_lpad`, `elo_rpad` — that `s * n`,
`padStart` and `padEnd` now call, and it rewrites `elo_patch`. A prelude
installed before 1.2.3 lacks the three new names, so repeat and padding on SQL
raise rather than answer:

```bash
eloc --prelude-only -t sql | psql "$DATABASE_URL"
```

Nothing else needs action.

### Security

- **JavaScript sandbox escape through `at()`.** When the operand types were not
  statically known, `at(x, k)` fell back to the typed array emitter and emitted
  a bare `x[k]`. A string key then walked the prototype chain:
  `at(at(_, 'constructor'), 'constructor')` reached the `Function` constructor,
  so an attacker-authored expression ran arbitrary host code during evaluation —
  from a plain string input, no data object. `at` now indexes only a real array
  by an integer and is null otherwise, through a `kAt` guard on JavaScript and
  an Array/Integer check on Ruby and Python (which erred rather than leaked, and
  now agree). SQL was never reachable. Reported by squ11z1.

- **SQL injection through the `fetch` object form.** `fetch(data, {key: path})`
  interpolated the mapping key into a SQL string constant without the identifier
  check the object-literal emitter already used, so a key supplied through the
  compiler AST API injected a sub-select — a single-statement read under default
  PostgreSQL settings. The key now goes through `assertSafeIdentifier`, as the
  object literal does; a parser-produced key is always an identifier, so no
  valid program is refused. Reported by squ11z1.

- **SQL injection through date, datetime and duration literals.** The three
  temporal emitters doubled the single quote but left the backslash raw, unlike
  the string emitter, so a value carrying a backslash — reachable through the
  AST API — escaped the literal when `standard_conforming_strings` is `off`
  (deprecated, non-default). The three now share one escaping helper that
  doubles the backslash and `E''`-prefixes, so the literal cannot be escaped
  under either setting. Reported by squ11z1.

- **Guard/check type injection through the AST API (Ruby).** `IRGuard.guardType`
  is `'guard' | 'check'`, but the transform copied it from the AST unchecked and
  the Ruby emitter interpolated it into a string literal, so a guard type set
  through the compiler AST API — never reachable from the parser — injected
  Ruby. The transform now rejects any value other than the two keywords, which
  closes it for every target at once. Found while auditing the reported fixes.

- **Unbounded allocation in `patch` and string repeat/padding.** `patch([], .N,
  v)` grew an array one element per step — quadratic in the SQL prelude — with
  no cap on `N`; and `s * n`, `padStart`, `padEnd` on SQL used bare
  `REPEAT`/`LPAD`/`RPAD` with no cap, where the other targets already bound them
  by `ELO_MAX_STRING_LENGTH`. A short expression could thus build a huge value
  on a shared database backend. The patch fill is now a single bounded
  concatenation (a 200k index went from minutes to milliseconds), and repeat and
  padding go through bounded prelude helpers, so every target enforces
  `ELO_MAX_STRING_LENGTH` as the security page already said. The patch half was
  reported by squ11z1; the SQL repeat/pad half was found alongside it.

- **`replace` and `replaceAll` are now literal, as documented.** A replacement
  string was passed straight to JavaScript's `String.prototype.replace` and
  Ruby's `gsub`, which interpret `$'`, `$&`, `\1`, … — so a replacement of `$'`
  expanded the output superlinearly and a replacement was not the literal text
  the documentation promised. Both targets now insert the replacement verbatim
  (a function replacement on JavaScript, a block on Ruby). Python and SQL were
  already literal. Reported by squ11z1 as the second half of the allocation
  issue; it is also a correctness fix.

### Internals

- Dependencies upgraded and security advisories cleared. The website's
  toolchain moved to Astro 7, which clears sixteen transitive advisories
  (including the two critical `@enspirit/elo` lockfile entries a scanner had
  flagged); the compiler's `pg` and `esbuild` dev-dependencies were bumped, and
  the CI workflow pins its third-party action to a commit and no longer persists
  the checkout credential.

## [1.2.2] - 2026-11-07

A patch release: seven fixes. Six are a disagreement between targets, where at
most one of them was right; the seventh is in the Node sandbox of `contrib/`.
No API change, no new construct, nothing newly refused.

### Before you upgrade

**If you run Elo on PostgreSQL, reinstall the SQL prelude.** The `split` fix
below adds an `elo_split` helper — the eleventh `elo_*` name — and a prelude
installed before this release does not have it, so `split()` on SQL raises
rather than answering:

```bash
eloc --prelude-only -t sql | psql "$DATABASE_URL"
```

Nothing else needs action. Every other fix changes what a *wrong* program
answered, never what a correct one did — so the public API is unchanged and no
program that worked stops working.

### Fixed

- A refused value's **path was empty on Ruby** where it is `.` on JavaScript
  and Python. `{a: 1} |> [{a: Int}]` — a record where a list was declared —
  reported `path: ''` there and `path: '.'` on the other two, so a host that
  reads the path to point at the input could not point at the whole of it. The
  cause is a truthiness difference the helper walked into: `err[:path] || '.'`
  is not a default in Ruby, where **an empty string is truthy**, and the same
  line in JavaScript and Python does default. Elo's own promise is that the
  same program means the same thing on every target, so the Ruby helper now
  reads `path`, `kind` and `message` through something that treats empty as
  absent. Found by the formula catalogue's new refusal checks, and pinned by
  `test/acceptance/failures/root-array-refused.elo`

- The **Node sandbox** of `contrib/sandboxes/node` could not see luxon. It
  evaluated the compiled code with an indirect `eval`, which runs in global
  scope, where the worker's own `require('luxon')` bindings are not visible —
  and the emitted helpers name `DateTime`, `Duration` and `Interval` as free
  names, `kMul` among them, so a real program died on its first multiplication
  with `Duration is not defined`. The three are now bound as parameters of a
  function built around the code, which is what `compile()` already does. The
  smoke test had missed it because its code strings are hand-written, on
  purpose, so that it needs no build; two that name luxon are now in it

- `Float()` of a string meant **two things on two Rubies**: `Kernel#Float("1.")`
  raises on Ruby 2.7 to 3.3 and answers `1.0` on 3.4 and later, so the same Elo
  program depended on the host's Ruby — where JavaScript, Python and PostgreSQL
  all answer `1.0`. Both places that asked the question were affected: the
  `Float()` selector and the schema parser behind `{ a: Float }`. Ruby now
  decides it with a `k_float` helper over Elo's own grammar — the one the
  JavaScript parser got in the entry below — so the four targets accept the same
  set, whatever Ruby is installed. The whole Ruby corpus is checked on 2.7, 3.2,
  3.3, 3.4 and 4.0. `Integer()` was checked the same way and needed nothing

- A string function whose **receiver is an expression** lost the parentheses
  around it. `startsWith('ab' + 'cd', 'abc')` raised on **Python** and
  `substring('ab' + 'cd', 1, 2)` answered `'abd'` there, because only the
  one-argument family (`upper`, `trim`, …) wrapped its receiver. And
  `contains(a + 'cd', x)` with an `x` the compiler cannot type fell through to
  the list registration, which did not wrap either: `["abfalse"]` on
  **JavaScript**, a `TypeError` on **Ruby**. PostgreSQL was right throughout

- An `if` expression used as an **operand** was mis-emitted on JavaScript, Ruby
  and Python: a conditional operator binds looser than almost everything, and
  the emission did not parenthesise itself, so the operator around it swallowed
  the condition — `1 + (if false then 10 else 20)` answered `20` on JavaScript
  and Python and raised a `TypeError` on Ruby, where the answer is `21` (and
  was, on PostgreSQL, whose `CASE … END` closes itself). Every arithmetic,
  string and unary operator was affected, with or without known operand types.
  The nine assertions the corpus already had passed by accident: `(if c then a
  else b) == x` groups as `c ? a : (b == x)`, which is truthy either way

- `split(s, '')` did not split a string into its characters, the only way Elo
  has to walk one: **Python** raised `empty separator` and **PostgreSQL**
  silently answered the whole string as a one-element list, where JavaScript and
  Ruby answer its characters. The SQL target gained an `elo_split` prelude
  helper for it — the eleventh `elo_*` name, so **reinstall the SQL prelude**
  (`eloc --prelude-only -t sql | psql "$DATABASE_URL"`) for `split` to keep
  working there

- `Int()` of a string meant three different things. **Ruby** read a leading
  zero as an octal prefix, so `Int('08')` raised and `Int('010')` was `8` where
  the other three targets answer `10` — every formula that parses a zero-padded
  identifier (a VAT number, a national register number, a postal code) was
  wrong or refused there. **JavaScript** parsed with `parseInt`/`parseFloat`,
  which stop at the first character they do not understand, so `Int('12abc')`
  was `12` and `Float('2.5abc')` was `2.5` where the other three refuse — and
  since that is the schema parser too, `{"age": "30 years"} |> { age: Int }`
  validated to `30` on JavaScript and failed on Ruby and Python. **JavaScript**
  also refused `Int(x)` on a Float it could not type statically, while its own
  typed `Int(3.7)` truncates, as all four targets do

## [1.2.1] - 2026-11-03

### Security

- Complete the fix for the JavaScript sandbox escape that 1.2.0 began. 1.2.0
  closed the reported chain (a non-string `fetch` key coercing past the
  denylist, and the `{__proto__: …}` literal), but the underlying flaw was
  broader: a JavaScript property read walks the prototype chain, so **any**
  host builtin whose name the seven-entry denylist does not list was still
  handed back as a live function — `[].map` is `Array.prototype.map`,
  `{a: 1}.toString` is `Object.prototype.toString`, and `fetch({}, 'toString')`
  the same through the runtime path. None escalated on their own, because the
  Function constructor stays denylisted at every hop, but the security model
  promises compiled code cannot reach host internals, and a leaked
  `.call`/`.bind` is the foothold a later gap would build on. Member access,
  `fetch` and `patch` on the JavaScript target now read an **own** property or
  null — a structural guard that closes every name at once, where a denylist
  could not — through a new `kMember` helper. Real data is unaffected: a key the
  author wrote is an own property and shadows any namesake on the prototype, so
  `{map: 42}.map` is `42`. Ruby and Python were never affected (both index data
  and never consult a prototype). Backported to 1.1.3 and 1.0.5.
  `{__proto__: 5}` reading as data, from the 1.2.0 note, is unchanged

## [1.2.0] - 2026-11-03

### Security

- Close a sandbox escape in the **JavaScript** target that reached arbitrary
  code execution, reported by Arthur Deierlein (c0rydoras) under coordinated
  disclosure. Two independent holes, chained as
  `fetch({__proto__: [].map}, [['constructor']])('alert(1)')()`: the `kFetch`
  runtime denylist compared a path segment against the forbidden meta-property
  names with `===`, which a non-string key slips past — `['constructor']` and
  an object with a `toString` both coerce to `"constructor"` only when the
  property read happens, after the check; and an object literal emitted
  `{__proto__: v}` with the bare key, running the `[[Prototype]]` setter rather
  than creating a data property, so `{__proto__: [].map}` produced an object
  whose prototype was a Function while still passing a `typeof 'object'` guard.
  `kFetch` and `kPatch` now coerce a segment to a string before the denylist
  (and `kFetchObject` defines a `__proto__` result key rather than assigning
  it), and the emitter writes `__proto__` as a computed key so it becomes an
  own property. Either fix alone closes the chain; both ship. The same flaw is
  patched in **1.1.2** and **1.0.4** for projects pinned below 1.2.0. Ruby and
  Python were never affected — neither coerces a non-string key nor exposes a
  prototype chain. A side benefit: `{__proto__: 5}` is now the data object
  `{"__proto__": 5}` on JavaScript, where it had silently lost the key


Three things happened in this release. Elo gained an optional static type
checker, so a mistake can be caught before the compiled code runs. A `.elo`
file became a program rather than a line — it can open with type definitions
and import other files. And the PostgreSQL target was taken seriously for the
first time: the SQL acceptance runner had been reporting psql's errors as
passes, and closing that hole uncovered twenty-six fixtures that were not valid
SQL at all.

Most of what follows was found by asking the same question of every target and
comparing the answers. Where they disagreed, one of them was wrong.

### Before you upgrade

Two kinds of program change behaviour: one that produced a wrong number, and
one the compiler used to accept and now refuses. Nothing else needs action —
the public API is unchanged, and everything newly refused is listed in Fixes.

- **An ill-typed call is refused at compile time, on every target.** `round('x')`
  compiled to `"x".round`, `floor(true)` to `true.floor`, `ceil([1])` to
  `[1].ceil` and `'hello' - 5` to `"hello" - 5` — raising at run time on Ruby
  and Python, and on JavaScript quietly answering a number instead:
  `Math.floor(true)` is 1, `Math.ceil([1])` is 1, `'hello' - 5` is `NaN`.
  `transform()` now refuses a call with no matching signature and an operator
  applied to types it does not accept, against the one signature table above
  every target's bindings. An argument the compiler cannot type still compiles,
  so `round(_.x)` on an undeclared input is unaffected; how much Elo demands to
  be typed stays `--strict`'s question
- **`let` binds each name once.** `let x = 1, x = 2 in x` answered 2 on Ruby,
  Python and SQL and was a `SyntaxError` on JavaScript, so it was a program
  that compiled and did not run everywhere. It is refused now, naming the
  duplicate and where it was first bound. A nested `let` still shadows, which
  is the unambiguous way to say it, and now shadows correctly on every target
  (see Fixes)
- **Arithmetic that was wrong is now right**, so four expressions change value:
  `7 / 2` was 3 on PostgreSQL and is now 3.5; `-7 % 3` was -1 on JavaScript and
  PostgreSQL and is now 2; `round(2 ^ -1)` was 0.5 on all four targets and is
  now 1; `2 ^ 3 / 16` was 0 on Ruby and is now 0.5. `2 ^ -1` on Ruby was a
  `Rational` rather than a Float, which `typeOf` reported as `'Tuple'`. Code
  that compensated for any of these needs revisiting

### Which version to depend on

Elo now says what it promises, in three tiers — stated here for the first time,
and written up in the README under
[Versioning](README.md#versioning-and-the-public-interface) and on the
reference page:

- **Public**, and it only breaks on a **major**: the language and stdlib and
  their intended semantics, the `elo` and `eloc` binaries, and the TypeScript
  entry points for parsing, compiling, evaluating and type-checking
- **Protected**, and it may break on a **minor**: the AST — its node shapes and
  its factory methods — and the type checker's `DiagnosticCode` set. The
  checker itself keeps working and keeps reporting; which code it uses for a
  given mistake may be renamed
- **Private**: everything else, including the shape of the generated code

So: **use `1.x` if Elo is a black box to you — the language, the CLIs,
`compile()`. Pin `1.2.x` if you build or read an AST, or branch on diagnostic
codes.** A change to either will always be called out under its own heading
here.

`src/index.ts` now lists every exported name under its tier instead of
re-exporting modules wholesale, and a test fails on an export in no tier, a
tier naming something no longer exported, a reintroduced wildcard, or a README
that puts a name in the wrong tier. The reachable surface is unchanged — 66
names before and after — so this declares what was already there.

And what to do when the behaviour you depend on is *not* promised: send an
assertion for it. One line under `test/fixtures/` turns something you observed
into something Elo owes you, and runs on all four targets on every commit —
see [Pin the behaviour you depend on](README.md#pin-the-behaviour-you-depend-on).

Two consequences worth stating. The generated code is deliberately *not* an
interface, so do not depend on how an expression translates, nor on the
target's own dynamic behaviour around it — but the two things a host genuinely
has to hold onto are promises: a failure's `kind`, `path` and `label` (its
`message` prose is not), and the ten `elo_*` SQL prelude function names, which
a host installs in its database.

In this release the only protected change is that a type definition holds
`definitions: TypeBinding[]` in one node, where it held one `name` and one
`typeExpr` — so code that *reads* a `typedef` node sees the list.
`typeDef(name, typeExpr, body)` still constructs one, so code that only
*builds* ASTs is unaffected.

### Language

- A source may open with a **type prelude** — `Person = { name: String }` on its
  own line, before any expression — scoping every expression below it. It is
  sugar for the `let Person = … in` that was previously the only way to name a
  type, so nothing downstream of the parser changed
- **Imports.** `import { Person } from './types'`, `import { double } from
  './lib'`, `import './lib' as lib`. A module is an ordinary `.elo` file: its
  type prelude is what it exports as types, its expression is what it exports
  as a value, and case decides which of the two an imported name means. Elo
  compiles to one self-contained expression with no runtime to link against, so
  an import is compile-time inlining — no new IR node, no compiler change, no
  new semantics to make portable. A module is read, parsed and bound once per
  program however many times it is imported. A name the module does not export
  is refused — for a value as well as for a type — naming the module and the
  line, so a typo is not something you meet as a `null` later. Cycles are
  refused by name, and `src/modules.ts` reads no files itself: it is given a
  loader, which is what lets the playground refuse an import rather than
  silently resolve one
- `%` is **floored on every target** — it takes the sign of the divisor, as Ruby
  and Python already did — so `x % n` stays inside `[0, n)`, which is what
  `day % 7` is written for. `/` is **real division on every target**, which
  PostgreSQL was the last to do
- `pow(Int, Int)` is declared a **Float**, because nothing tells the compiler
  the exponent's sign and `2 ^ -1` is 0.5. The declaration was simply false, and
  everything dispatching on Int versus Float picked the wrong implementation
- `Duration` and `Data` are usable as **schema types**, as the documentation
  already said: `let X = { d: Duration } in …` was refused with "Unknown type
  selector"
- A name bound to a **field read can be called**: `let f = o.g in f(1)` was
  refused because the read is opaque, though `o.g(1)` was already allowed. This
  is what an import of a module's function needs

### Added

- **`eloc --typecheck`**, an optional static type checker. It walks the AST
  before the compilers and reports unknown functions, wrong arity, arguments of
  the wrong type, operators applied to types they do not accept, and conditions
  that are not Bool, with a `line:column:` for each. It collects rather than
  throws, so one pass reports every problem. It is silent about what it cannot
  know, and it reads **declared schemas**: given `let Order = { total: Int },
  order = _ |> Order`, it reports a field the schema does not declare — the
  worst class in practice, because it fails silently at runtime as `undefined`,
  `nil` or `NULL` rather than raising — a declared field used at the wrong type
  through any depth of nesting, a lambda parameter typed from a list's element
  type, and an operation only some members of a union support. `:?` makes a
  field `T|Null` and using it as a `T` is reported, with narrowing for the four
  idiomatic ways to handle it (`|`, `if isNull`, `if isNotNull`, `guard
  isNotNull`). The guarantee: **if the checker is silent, every target compiles
  the program** — asserted by an integration test that rebuilds a corpus from
  the signature table. What it does not see is documented alongside it
- **`eloc --strict`** turns the silence about unknown types into a diagnostic,
  which in practice reads as a contract: declare your input. **`eloc
  --input-type '<type>'`** declares the input's shape from outside, for a host
  that already knows it — a formula editor that knows its columns. Both imply
  `--typecheck`
- **`eloc --optimize`** compiles with the checker's types, so a lambda
  parameter typed from a declared list's element type gets a typed operation
  rather than a runtime dispatcher. It implies `--typecheck` and refuses to
  annotate a program the checker reported on. The benefit is proportional to
  how much the program declares
- **Every compile-time refusal names a line, a column, and the file** when the
  source came from one — the transform's, the emission's and the AST factories',
  not only the parser's. On the ordinary compile path, not only under
  `--typecheck`. `parse(source)` still produces a plain AST; positions are
  recorded on request with `parse(source, { locations: true })`, and an AST with
  positions compiles to byte-identical code
- **A failure is a message and a kind.** Compiled code now raises an error
  carrying `kind` — `'schema'`, `'missing'`, `'constraint'`, `'guard'` or
  `'check'` — with the path it happened at and the label it was written under,
  on JavaScript, Ruby and Python. A host that has to tell data that never
  arrived from data that arrived and was refused had only the English to go on,
  so the wording of a diagnostic was a public interface without saying so.
  `message` is unchanged
- **`compile(source, { runtime, loader, file })`** resolves an import header the
  way `elo` does. A host with no loader keeps today's refusal word for word:
  reading a file is a capability it grants, not one the compiler takes.
  `nodeLoader` is exported from **`@enspirit/elo/node`**, a second entry point,
  so `@enspirit/elo` itself stays importable in a browser
- `eloc --prelude-only -t sql` returns **the SQL prelude from the compiler**,
  where it used to print `-- No prelude needed for SQL`, which was false. Its
  ten PL/pgSQL helpers lived only in `docker/init.sql`, so a host compiling Elo
  to SQL had no way to obtain them and nothing checked that the file and the
  emitters agreed. `eloc -p -t sql` now explains that they are installed in the
  database rather than prepended, and exits 1 rather than emitting a comment
- Also exported for hosts: `parseTypeExpr`, `formatDiagnostic`,
  `typecheckWithAnnotations`, `TypeAnnotations`, `readProgram`,
  `isPreludePrependable`

### Fixes

#### PostgreSQL

Closing the hole in the SQL acceptance runner — psql exits 0 after an error
unless `ON_ERROR_STOP` is set, so invalid SQL had been reported as a pass —
turned up twenty-six fixtures that psql rejected. Every one of these was
invisible for that reason.

- A list literal could not be indexed: `ARRAY[1, 2, 3][1]` is a syntax error
  where `(ARRAY[1, 2, 3])[1]` is 1, so `at`, `first` and `last` on a list
  written in place compiled to SQL psql refuses. The fixtures only ever indexed
  `_`, which parses either way
- An empty list compiled to `ARRAY[]`, which PostgreSQL rejects outright: an
  array constructor takes its element type from its elements. Every use of `[]`
  on SQL was invalid. The element type is now inferred from the list or from
  what the consuming operation requires, and the two places that seemed to need
  one do not — `xs == []` is `CARDINALITY(xs) = 0` and `xs + []` is `xs`
- `reverse([])`, `sort([])` and `unique([])` answered null where Elo says `[]`:
  `ARRAY_AGG` over zero rows is NULL, not an empty array
- An object field read was text whatever the field held, so
  `{ budget: 1500 }.budget = 1500` had no operator at all and arithmetic and
  ordering were as broken and more quietly — `'10' < '9'` is not an ordering.
  A field read is now cast to the type its context needs
- A jsonb value compared against a native SQL value had no operator either, and
  the worst case was not even a type error: `jsonb = 'Alice'` reads `'Alice'`
  *as json*, where a bare word is not valid json, so the complaint was about the
  literal. Everything in Elo's data family — object literals, `fetch`, `patch`,
  `merge`, `deepMerge`, `Data` — is tracked as jsonb and compared against jsonb
- A chain of member reads off a json value was not a json operation at all and
  fell through to the SQL dot: `fetch(d, .user).name` gave "syntax error at or
  near `.`". The chain now resolves in one `#>>` read
- `flat` emitted a second `UNNEST` of a scalar — "function unnest(integer) does
  not exist" — because PostgreSQL has no array of arrays, and a ragged list
  could not be built at all. It concatenates the parts instead, which never
  constructs the nested array
- `sum(xs, init)` folded against a literal zero, so the init had to be numeric:
  `sum([P1D, P2D], P0D)` could not put an interval next to an integer
- `floor(x)` and `ceil(x)` on a value of unknown type compiled to `x` —
  flooring did nothing — because `floor(Int)` is the identity and came first in
  the registration order
- A `let` binding a member read lost the member's type: `let one = { one: 1 }.one
  in one == 1` bound `->>'one'` as text and then had no operator for
  `text = integer`. It was the one place where naming a subexpression changed
  what a program meant
- `SET LOCAL search_path = ''`, which the postgres sandbox recipe recommended,
  made every helper call fail: the compiler emits them unqualified
- A list PostgreSQL cannot represent is **refused instead of emitted**. An array
  carries one element type and nests only rectangularly, so `[1, 'two']`
  compiled to `ARRAY[1, 'two']` ("invalid input syntax for type integer") and
  `[[1], [2, 3]]` to a nested array psql rejects outright. The compiler now says
  what it found and what to do instead — one type, or carry the value as `Data`.
  `[1, 1.5]`, `[D2024-01-01, NOW]` and `[1, null, 3]` are unaffected, since
  PostgreSQL unifies those

#### The CLIs

- **A `.elo` file is one program, not one expression per line.** Both CLIs split
  a source on newlines and compiled each line as its own program, so an
  expression spanning lines was handed to the parser in pieces — a type prelude
  followed by a multi-line schema was refused with "Expected IDENTIFIER but got
  EOF" — and a file of several expressions quietly produced several programs. A
  source is now an optional type prelude and one expression whose newlines mean
  nothing. The line-wise reading was only ever a test convention, for a fixture
  corpus of one-line assertions, and moved to `--lines`, which the corpus and
  the acceptance runners pass. A source holding two expressions is a parse error
  naming what was left over, with a hint pointing at `--lines`

#### Every target

- `(1 == 1) == true` was unparseable on PostgreSQL, whose comparison operators
  are non-associative, and **silently wrong on Python**, which chains
  comparisons: `1 < 2 == True` means `1 < 2 and 2 == True`, so `(1 < 2) == true`
  answered False. A comparison inside a comparison is now parenthesised
  whatever the precedence table says
- `let x = 1 in let x = x + 1 in x` is 2 and the inner binding leaves the outer
  one alone. **No target got both halves of that right**: JavaScript threw
  `ReferenceError: Cannot access 'x' before initialization`, Ruby and Python let
  the inner assignment overwrite the outer binding for the rest of the
  expression. A shadowing local is now emitted under a name of its own. With it:
  a type definition can build on the one it shadows, a lambda bound to a
  shadowing name calls the one it shadows, and a subtype constraint variable no
  longer overwrites a binding of the same name on Ruby
- `let x = 1, guard x > 0 in x` parsed while `let T = Int, x = 1, guard x > 0 in
  x` did not, because a value binding reached through a type definition was read
  by a near-copy of the binding loop that knew about `in` and not about the
  guard sugar
- `round(2 ^ -1)` answered 0.5 on all four targets rather than 1, because the
  type table declared `pow(Int, Int) -> Int` and `round` of an Int is the
  identity
- Two constructs emitted code no target could run, and are refused now:
  `fn( a, a ~> a )` compiled to `(a, a) => a`, `->(a, a) { a }` and
  `lambda a, a: a`, a syntax error in all three languages that have lambdas;
  and `{ i: Interval }` compiled to a call to an undefined `_p_Interval`, since
  `Interval` was on the schema-type allowlist with no runtime parser in any
  target. The `Interval(...)` constructor is untouched. Two type definitions of
  one name in one scope are refused too — they compiled, and the second
  silently won
- A hundred type definitions no longer hit the transform's depth guard, which is
  meant for deeply nested expressions: `let T1 = Int, … T101 = Int in 1` failed
  with "Maximum expression depth exceeded (100)", because each definition
  wrapped the body it scoped. They are one node now, and a thousand compile

#### Python

- `D2026-03-01 + P1M` landed on **31 March**: the duration was a millisecond
  count, so a month became thirty days. A plausible date, one day off, and
  wrong only for months whose length is not thirty — `D2026-04-01 + P1M` was
  right by accident. JavaScript, Ruby and SQL were all doing calendar arithmetic
- `_ + P1D` emitted a bare `+`, which raises, and `_ == P1D` answered **false
  for equal durations**, because the dynamic operators were registered as a
  fallback rather than as implementations and the arity fallback picked
  `add(Int, Int)` and `eq(Int, Int)`
- `flat([1, 2])` raised "'int' object is not iterable" where the other three
  targets pass a non-list element through

#### Ruby

- `datetime - datetime` on operands of unknown type emitted a bare `-`, and
  Ruby's DateTime difference is a `Rational` number of days rather than a
  duration — so the dynamic path answered `(1/1)` where the typed path answered
  86400 seconds
- The ten period boundaries on a value of unknown type picked `Date#end_of_week`,
  which is a Date at midnight rather than the last instant of the day
- `2 ^ -1` was `Rational(1, 2)`. It compares equal to 0.5, so only `typeOf`
  showed it — answering `'Tuple'`, the dispatcher having no case for a Rational
- `1.5 / 2.0` went through the dynamic divider with both types known, and
  `div(Float, Int)` emitted a bare `/`, which truncates: `2 ^ 3 / 16` was 0.
  Numeric division goes through `fdiv` for all four Int/Float combinations now,
  because a declared Float can still be an integer at run time
- `p_data` and `p_duration` were dead code that did not work — JSON parsed
  without `symbolize_names` never compared equal to an Elo tuple, and a `rescue`
  modifier that did not return handed invalid JSON back as the raw string.
  Wiring the helpers up is what exposed it

#### JavaScript

- `reverse([1, 2, 3])` raised `TypeError: split is not a function`: the
  registration sat inside the loop over the String functions, and `reverse` is
  the one name there whose String emission is wrong for a list

#### JavaScript and Python

- A month survived neither being **scaled** nor being **subtracted**:
  `D2026-03-01 + P1M * 2` was 30 April rather than 1 May on both, and
  `D2026-01-31 + (P1M - P10D)` was 20 February rather than 18 on JavaScript,
  where `sub(Duration, Duration)` was never registered at all and fell through
  to the millisecond-collapsing dynamic helper. An integer now scales each
  component and subtraction keeps both operands'. Ruby and PostgreSQL were
  right throughout

#### Website

- The documentation sidebars could not be scrolled to the end. The table of
  contents was capped at `max-height: 100vh` while the panel it lives in sits
  below the site header, so the bottom entries hung below their own sticky
  scroll container — the reference page simply lost everything from "Data
  Formats" down. The rule had been copied byte-identically into three
  stylesheets, which is how the same bug ended up on all three pages

### Internals

Not user-visible, but it is why the list above is as long as it is: the same
walk was written once per target, so a feature added to emission was added four
times and three of them were forgotten.

- The walk from IR to target code exists once. A target is an `Emitter` — flat
  data and plain functions, one per node kind, each handed its children already
  emitted. `src/compilers`: 1800 → 1618 lines
- All three targets build their emitted type parser from the same combinators,
  rather than two of them emitting 120 lines of hand-written loops as a string
  template in a language TypeScript cannot check
- The parser lost 263 lines: one way to read a comma-separated list instead of
  fifteen, the precedence ladder as data, and guard/check told apart by three
  tokens of lookahead rather than by three save/restore pairs
- Five registries of what a function accepts are pinned to each other by a
  test, in both directions. Thirty-two documented stdlib functions had no type
  entry at all and inferred `any`, poisoning everything downstream
- The SQL acceptance runner installs the prelude from the compiler and stops
  passing on psql errors. The acceptance corpus now executes four ways per run,
  the fourth being every fixture recompiled under `--optimize` and executed,
  which is what holds the annotations equivalent to the unannotated emission

### Known limitations

- The acceptance suite is green only under `TZ=UTC`, because a period boundary
  is an instant in the host's zone on JavaScript and Ruby and in the input's
  zone on PostgreSQL: `startOfDay(t)` does not agree across targets off UTC.
  Deciding what a boundary means is a language question and is still open
- A divided duration has three nominal lengths across the four targets:
  `inDays(P1Y / 2)` is 182.5 on JavaScript, Ruby and Python and 180 on
  PostgreSQL, which divides the calendar components. Underneath it, a month is
  30 days on three targets and 30.436875 on Ruby. Scaling and subtraction are
  fixed in this release; division needs a rule chosen between three defensible
  ones and is still open
- The acceptance suite is green only under `TZ=UTC` (see above), which is the
  same open question seen from the test runner
- Arithmetic on a fetched value — `fetch(d, .n) + 1` — needs a cast SQL cannot
  infer, so it works under `--optimize` with a declared schema and not otherwise
- `typeOf` inspects the value, so a whole-valued Float reports as `'Int'` on
  JavaScript, which has a single number type. It is the one case where `typeOf`
  is target-dependent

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
