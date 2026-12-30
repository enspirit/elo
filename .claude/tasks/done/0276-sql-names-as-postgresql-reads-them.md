# SQL names as PostgreSQL reads them

Left open by the independent review of PR 41: "Long names collide in SQL" and
"A free name in SQL is not always a column".

## Long names

PostgreSQL keeps 63 bytes of a name and drops the rest without a word.
`let <70 x>a = 1, <70 x>b = 2 in <70 x>a` emitted two aliases that are one
name to PostgreSQL, and the inner binding answered for the outer: 2, not 1.
The other targets answer 1.

The root cause is the one of the whole series: the name was written as Elo
means it and read as the target means it. `binding`, `column` and the alias of
a `let` in `sql-code.ts` now refuse a name PostgreSQL would cut (`wholeName`).
Refused, not shortened: a shortened name is another name the program did not
write.

## Free names

A free name is emitted quoted, which makes it a column and not a keyword
(`current_user`). Two things remain that a quoted name can be:

* a **system column**: `ctid`, `xmin`, `xmax`, `cmin`, `cmax`, `tableoid`.
  Refused by list in `column`.
* the **name of a table or alias** of the host's query, which is the whole
  row. The compiler does not know the host's query, and PostgreSQL has no
  syntax for "a column and nothing else" without the table's name. It reads
  nothing a free name could not read column by column. Documented in
  running-safely.astro: select from a view or subquery that holds only what
  an expression may read. **Not closed by construction**: closing it needs the
  host to declare its columns, which is a feature, not a fix.

## Seen red

* `sql-refusals.elo`: the two long `let` were selected and answered (not
  refused) before the change.
* `sql-code.unit.test.ts`, "SQL names are the ones PostgreSQL reads": 2 tests
  red before the change. The system columns are asserted there and not only in
  `sql-refusals.elo`, where they are refused for want of a table either way.
* `reference/let-expressions.elo`: two names of 61 characters, the longest
  that is kept whole, on the four targets.
