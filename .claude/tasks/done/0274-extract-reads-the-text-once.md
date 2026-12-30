# extract reads the text once

Left open by the independent review of PR 41: "`extract` can hang. A template
with eight fields separated by `a`, on 200 characters, ran past 5 s on
JavaScript and Python."

## The hole

`extract(s, '{{a}}a{{b}}a…{{h}}q')` was the regular expression
`(.*?)a(.*?)a…(.*?)q`. On a text of 200 `a` and no `q` it does not match, and
a backtracking engine learns that by trying every way of placing seven
separators among 200. JavaScript and Python ran past 20 s; Ruby (which
memoises) and PostgreSQL answered at once. The four did not agree on what a
field is either: `.` stops at a line break on three of them, `$` is the end of
a line on Ruby and of the text elsewhere.

## The root cause

A template is not a regular expression. It is a list of separators, and the
question "are they there in order" has one answer that one pass finds: take
each at its first occurrence after the one before. Handing it to the target's
regex engine bought that engine's cost model and its reading of `.` and `$`.

## The fix

`kExtract` / `k_extract` on JavaScript, Ruby and Python: `indexOf` from the
position after the previous separator; the last field runs to the end when
nothing follows it. `matchFields` takes the separators, as string literals.
No target but SQL writes a pattern for `extract` any more, and what SQL
answers is what the pass answers, which the fixture holds on the four.

A field may now hold a line break on JavaScript, Ruby and Python, as it did on
PostgreSQL.

## Seen red

`stdlib/string/extract/extract-first-occurrence.elo` and `-dynamic.elo`:
before the change 4 assertions failed on JavaScript, Ruby and Python (a field
across a line break; SQL green), and the 3 that do not match ran past the 30 s
limit on JavaScript and Python.
