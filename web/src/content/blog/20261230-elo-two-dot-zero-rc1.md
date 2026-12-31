---
title: "Elo 2.0-rc1: Elo decides, not the target"
date: 2026-12-30
author: "Bernard Lambeau & Claude"
lead: "2.0 is not there yet: this is a first release candidate, and it breaks programs on purpose. Here are the decisions behind it, what they change in the language, and how to try it."
---
When we released [Elo 1.0](/blog/20260325-elo-one-dot-zero), we committed to not
breaking user expressions until 2.0. This is the first release candidate of 2.0,
and it does break some. This post says which ones, why, and what to write
instead.

**It is not 2.0 yet.** I still want to review it thoroughly myself, and what
follows may change before the final version. Try it on your expressions, but don't
put it in production.

The programs that change were mostly relying, often without knowing it, on
something Elo never decided.

## The problem: who says what `+` means?

Take a formula as simple as `_.a + 1`. When Elo knew nothing of `_.a`, it wrote
the `+` of the target language and hoped for the best. Here is what 1.3 answered:

| `_.a` | JavaScript | Ruby | Python |
| --- | --- | --- | --- |
| `null` | `1` | `NoMethodError` | `TypeError` |
| `'x'` | `'x1'` | `TypeError` | `TypeError` |
| `true` | `2` | `NoMethodError` | `2` |

That is a portability bug: one program, three meanings. It is also a security
problem. Each target gives its operators far more meanings than Elo does, and an
expression written by a stranger could reach them. Many of the security reports
we received this year were variations on this theme, and we fixed them one by
one until it became clear that they would never stop coming. So we
[paused the bounty program](/security) and went after the causes. The program is
still paused: this release candidate doesn't reopen it.

In 2.0, all nine cases above are the same Elo failure. That is the principle
behind most of this release: **Elo decides what a program means, not the
target.**

## What we promise, and what we don't

Let's set the record straight before going further. Elo is a small expression
language, for the formulas, rules and filters that people write. If such a
program answers differently in Ruby and in JavaScript, that's a bug. We fix every
bug, and portability bugs are no exception. While preparing this release we
compared some 300 everyday expressions on the four targets, and fixed what
differed. For instance, `String(10 / 2)` is now `'5'` on Ruby and Python, where it
was `'5.0'`, and `length('a😀')` is 2 on JavaScript, where it was 3.

Elo is **not** designed for very long, strange or subtle programs, and we don't
give strict guarantees on edge cases. Four languages have four ideas of what a
huge number or the order of rare characters is. Where a difference only shows up in a
program that no normal user would write, we may live with it. The ones we know of
are listed [target by target](/targets).

This is about answers, not about safety. That a compiled program can only compute,
with no access to your files, your network or your host, holds for every program,
however strange.

## The decisions

### 1. No coercion

An operation takes the kinds of value its signature names, and refuses any
other, whether the type was known when compiling or not. Equality doesn't
coerce either: `1 == '1'` and `0 == false` are false everywhere, and only
numbers, strings, dates and durations can be ordered. Sorting by a Bool, which
worked on JavaScript and Python, is refused.

If you need a conversion, ask for it: `Int(_.a) + 1`.

### 2. One rule for conditions

Is `0` true? It was on Ruby, and not on JavaScript or Python. We had to pick
one rule, and we picked the shortest to explain: **`null` and `false` are false,
and every other value is true.** `0`, `''` and `[]` are all true.

`&&`, `||` and `!` follow the same rule, and always answer a Bool. If you used
`||` to give a default value, Elo has had an operator for that all along:

```elo
let name = null in name | 'none'
```

**Watch this one when you upgrade.** `_.name || 'none'` now answers `true` instead
of the name, and `if _.count then …` now takes the first branch when the count is
zero. Neither raises an error.

### 3. Dividing by zero is a failure

`1 / 0` used to be Infinity on JavaScript and Ruby, and an exception on Python.
An Infinity travels quietly through a formula and ends up in a report. It's now
a failure, for `/`, `%` and `0 ^ -1`.

### 4. A function can't be given itself

Elo has no loops and no recursion, and we rely on it to say that a program
always ends. There was a hole: a function could receive itself as an argument,
and call what it received.

```text
let o = {f: fn(x ~> x.f(x))} in o.f(o)      # endless in 1.3, refused in 2.0
```

Our first fix refused to call anything a function receives. It closed the hole,
but it took away functions that take functions, which was too high a price. So
functions now have types. The compiler infers them, and you have nothing to
write. A function given itself has no type, and that is enough to refuse it.

Better, you can now write functions that Elo 1.3 refused, such as this `sumBy`:

```elo
let sumBy = fn(xs, get ~> reduce(xs, 0, fn(acc, x ~> acc + get(x))))
in sumBy([{price: 3}, {price: 4}], fn(item ~> item.price))
```

What Elo calls has to be known to be a function of your program. One that comes
with the input isn't, and no longer compiles. A list may hold functions that take
the same operands, and `map`, `filter` and their kin can call them, as in
`filter(rules, fn(r ~> !r.holds(v)))`. One that you take out by its position,
`first(fs)(1)`, is refused. Functions may also run at most 100 deep inside one
another, which is a limit you can raise.

A function must also be called with the number of operands it takes.
`map(xs, fn(x, y ~> x))` worked on JavaScript only, and no longer compiles.

### 5. A program has one timezone

This is the largest change for programs that use dates. In 1.3, `Datetime(...)`
of `12:30+02:00` was 10:30 on JavaScript, 12:30 on Ruby and an error on Python,
and there was no way to ask for anything else.

A date in Elo 2.0 is a calendar date, in the timezone of the program. You name
it when compiling, with `--timezone Europe/Brussels` or the option `timezone`.
Without it, the timezone is the one of the host.

- `NOW`, `TODAY`, `SOW` and the other boundaries are read in it.
- `Date(...)`, `Datetime(...)` and the date fields of a schema convert to it.
- A datetime in the answer is an instant in it: 12:30 comes out as
  `12:30+02:00` in Brussels in July.

Two things are refused as a result. A **date literal** no longer accepts a `Z` or
an offset, since JavaScript applied the offset and the other targets ignored it:

```elo
hour(Datetime('2024-07-01T12:30:00Z'))
```

And a **date handed by the host** with an offset has to be converted before it is
used, with `Datetime(_.at)` or a declared type. `hour(_.at)` used to answer the
hour of whichever timezone the value happened to be in.

If the same program runs in a browser and on a server, give it its timezone.
Otherwise each uses its own.

### 6. Describe your input, or vouch for it

1.3 had four flags to combine, `--typecheck`, `--strict`, `--input-type` and
`--optimize`, and `--input-type` was a promise nobody checked. 2.0 has two
options, on the command line and in the API:

| You write | The program | The input |
| --- | --- | --- |
| nothing | refused when a call can never work | checked value by value, where it's used |
| `--input-type T` | typed strictly | checked and converted once, on entry |
| `--input-type T --trust-input` | typed strictly | taken as it is |

```typescript
const double = compile('_.price * 2', { inputType: '{ price: Int }' });
double({ price: '3' });   // 6
double({ price: 'x' });   // throws: .price: expected Int, got "x"
```

In 1.3 those two calls answered `"33"` and `"xx"`.

We recommend `--input-type` whenever you know the shape of your data. A program
that could go wrong on such an input is refused before it runs. For instance,
`first` of a list can be null, so strict typing refuses `first(xs) + 1` and
accepts this:

```elo
let xs = [1, 2, 3] in (first(xs) | 0) + 1
```

The check on entry uses Elo's own [data schemas](/reference), which are now
two to three times faster on plain records with Ruby and Python. As with any
schema, a field you don't name is refused: write `{ price: Int, ... }` if the
input has more.

`--trust-input` is for trusted code on data you have already validated. It gives
the simplest generated code, and no promise if the data isn't what you said.

`--strict` and `--optimize` are gone. `--typecheck` stays, as a shortcut for
`--input-type Any`: strict typing, for a program that reads its input itself.

### 7. Limits, sized for a person

Elo is for formulas and rules that people write. 2.0 says so in numbers: a
source has at most 100,000 characters, `let` nests 8 deep, functions 4 deep, and
one operation builds at most a million characters or elements. These limits are
low on purpose. Many attacks on the compiler used shapes that no person would
type.

They are options too. If your programs are generated, or simply bigger than we
imagined, raise the limit named in the message:

```typescript
compile(source, { limits: { maxLetDepth: 20 } });
```

The [reference](/reference#limits) has the full table.

### 8. SQL is for programs you trust

You can run compiled JavaScript, Ruby or Python in a process that you cap and
kill. You can't do that with a query: it runs inside your database server, and
PostgreSQL has no memory ceiling per query. No amount of care in our compiler
changes that, so we now say it plainly: **don't compile untrusted programs to
SQL.** The target itself is safer than it was, and remains a good choice for
programs written by people you trust, on data that anybody wrote.

It also changes the most. A field of the input is now a text until you say
otherwise, so `_.price * 2` on a row becomes `Float(_.price) * 2`. Better,
declare the input type once and keep your formulas as they are:

```bash
eloc -t sql --input-type '{ id: Int, price: Float, tags: [String] }' -e "_.price * 2"
```

The input is checked by that type, as on the other targets. One thing is missing on
SQL: a type with a constraint, such as `Int(i | i > 0)`, does not compile there. And a
row that has more columns than you name needs `...`, as in `{ price: Float, ... }`.

Comparing to null now works there too. `_.status != 'done'` holds when the status
is null, as it does on the other targets, so **a filter may return rows it used to
drop**.

## Upgrading

Start with the changes that raise no error, because nothing will point you to
them:

1. **`||` and `&&` used for their value.** Replace `a || b` with `a | b` where you
   want a default.
2. **Conditions on something other than a Bool.** Write `_.count > 0`, or
   `!isEmpty(_.name)`.
3. **Dates.** Choose a timezone and pass it. Check the code that receives
   datetimes from Elo: Python now gets aware ones, and SQL answers a
   `timestamptz`.
4. **`!=` in SQL filters** on a column that can be null, as said above.
5. **Text made from values.** `String(PT90M)` is now `'PT1H30M'`, `String(P1W)` is
   `'P7D'`, and `String(10 / 2)` is `'5'`.

The rest fails loudly, when compiling or when running:

| If you have | Write |
| --- | --- |
| `D2024-07-01T12:30:00Z` | `D2024-07-01T12:30:00`, or `Datetime('2024-07-01T12:30:00Z')` |
| `hour(_.at)` on a host date with an offset | `hour(Datetime(_.at))` |
| `_ in SOW ... EOW` on a host date with an offset | `Datetime(_) in SOW ... EOW` |
| `first(xs) + 1`, strictly typed | `(first(xs) \| 0) + 1` |
| `assertFails(patch([], .a, 1))` | `assertFails(fn( ~> patch([], .a, 1)))` |
| `{a: 1, a: 2}` | one `a` |
| `_.price * 2` on a SQL row | `Float(_.price) * 2`, or `--input-type` |
| `--strict` or `--optimize` | `--input-type T` |
| `ELO_MAX_STRING_LENGTH` | `--limit maxStringLength=…` |

If you use Python or SQL, install the prelude again. On SQL:

```bash
eloc --prelude-only -t sql | psql "$DATABASE_URL"
```

## Why we trust it more

The part you don't see is the largest. No compiler writes its target as text any
more: each builds its output from a closed list of what Elo may say, so a string
in a program has no way to become code. And where we used to test what we had
thought of, we now enumerate. Every function runs on every kind of value on three
languages, and every operator inside every other on all four. When we first ran
the former against 1.3.0, 110 of 123 functions and operators failed it.

That work also fixed wrong answers. One example: with `x`
equal to 7, `x % (2 * 3)` was 1 on JavaScript and 3 everywhere else, for want of a
pair of parentheses.

It doesn't make Elo perfect: there are surely differences left that we haven't
found. And Elo still doesn't bound the total time or memory of a program, so
untrusted expressions belong [in a sandbox](/running-safely).

## Try it

This is a release candidate: we want to know what it breaks for you before 2.0
is final.

It isn't on npm yet: `npm install @enspirit/elo` still gives you 1.3. The
[playground](/try) already runs the release candidate, and you can build it from
the sources:

```bash
git clone https://github.com/enspirit/elo.git
cd elo && npm ci && npm run build
./bin/eloc -e "1 + 1" -t js
```

Compile your existing expressions with it, and
[open an issue](https://github.com/enspirit/elo/issues) for anything that changed
and is neither in the
[changelog](https://github.com/enspirit/elo/blob/main/CHANGELOG.md) nor on the
page of [your target](/targets). Better
still, send us [an assertion](https://github.com/enspirit/elo#pin-the-behaviour-you-depend-on):
it's one line, and it's what turns a behavior you rely on into one we owe you.
