# 0272 — What the independent review found

An independent review of the pull request, on commit cf07943, asked for two
fixes before a merge and listed smaller ones. Each was reproduced first.

## 1. SQL ordered two fields as text (introduced by 0259)

`_.id < _.price` with id 10 and price 9.5 answered true. Since 0259 a field of
the input is read from its JSON form with `->>`, which is text, and PostgreSQL
orders two texts without a word. One text against a number is its own refusal;
two texts is a wrong answer.

The constructors now know it: a field read whose type nothing says is marked
(`textOfUnknownType`), a list of two of them too, and `<`, `>`, `<=`, `>=`,
`LEAST`, `GREATEST` and `ordered` (sort, min, max of a list) refuse two marked
operands, with a message that says what to write. A cast is new code and
carries no mark; a String field is not marked.

Red first: 10 programs in `sql-code.unit.test.ts`, and 8 that must still
compile. Equality is left alone: refusing `_.a == _.b` costs every program that
compares two names, for the sake of `10` against `10.0`. Said in the changelog.

Keeping the JSON type instead (`->`, and a comparison of two jsonb values) was
the other way. It needs every consumer of a field to choose between the two
reads, and MIN, MAX and ORDER BY over jsonb do not exist. Not taken.

## 2. An operand of a wrong known type next to an unknown one (in 1.3.0 too)

`replaceAll('a' * 1000000, _ | 'a', ['b' * 9000000])` passed the string limit
on Ruby. With one operand unknown the call takes the implementation written
for anything, which checks the operands that are unknown. The list was known,
so it was not looked at, and went to `gsub` as a hash of replacements.

`unprovenOperands` now also holds an operand whose type the function does not
take. Red first: the matrix writes each operand of each function in place, of
each kind in turn, with the others unknown: 1,261 calls. 487 failed, with
4,695 host errors on JavaScript, 3,977 on Ruby and 4,577 on Python. Now none.

The same run found, and they are fixed with their own assertions in
`test-grouping.sh`, which now also puts a bare value under every form:

* `1.startswith(x)` and `1.toUpperCase()`: a number as a receiver does not
  parse in Python or JavaScript;
* `-3::text` on SQL, which is `-(3::text)`.

And one it does not close: a function called with a number of arguments it
does not take is dropped or invented on JavaScript and the host's own error on
Ruby and Python. What Elo says of it is a decision about the language. Counted
in `compare.js` (`ARITY`, 56 combinations), which fails the day none is left.

## 3. Smaller

* Sorting: the kinds of the keys are checked in one pass and the target orders
  them. Ruby 2.5 s to 0.27 s for 100,000 numbers, Python 0.63 s to 0.07 s. Same
  refusals, a list of one included.
* `a && b` and `a || b` answer an operand and were typed Bool, so
  `(_.s || false) == true` was two Bools to the emitter. Bool only when both
  operands are. Fixture `condition-answers-an-operand.elo`, red on JavaScript
  and Python, green on Ruby.
* Python `Data` catches `RecursionError`. Checked by hand only: the depth at
  which a parser gives up is each target's own, so no fixture says it.
* The security page said `--optimize` trusts a declared input type. Since 0271
  it does not.

## Left open, all in 1.3.0 as well

Recursion through a function stored in data, `extract` backtracking on some
templates, a failed SQL `assert` closing the connection, a free SQL name that
is the table or `ctid`, SQL names past 63 characters, conditions that are not
a Bool, a function called with the wrong number of arguments, `length` of an
array column of a row bound as input, and Ruby `Float()` of a BigDecimal.
