# 0315 Schemas that answer the value

The input is read once by Elo's own schemas (0314), so what they cost is what
`--input-type` costs. A parser answered an object per value it read, with its
path as text, for a failure that almost never comes.

## How

- A parser is `(v, w)` and answers the value. A refusal is written in `w[2]`,
  beside the count of the walk, and the path is built on the way out. No value
  can pass for a failure, and a failure nobody looked at is still raised by
  `pRead`, which replaces `pUnwrap`.
- `kOwn`, the own-property read of `kMember`, for a value a schema already
  knows to be a record.
- The names of a schema are looked up, not searched for one by one.
- The three targets count the values they read alike (`maxValueSize`).

## Checked

No behaviour changes, so nothing could be red first. The former and the new
schemas were compared on 1,500 random types with 40 inputs each, on JavaScript,
Ruby and Python: the same answers, messages, kinds, paths and labels (60,000
runs per target, 22,046 of them refusals). Two failure cases were added:
a union tried before the failure, and a field missing under a typed extra.

Reading 200,000 records of a Float and an Int, before and after: Ruby 612 and
171 ms, Python 298 and 124, JavaScript 81 and 47. Records of seven
fields with a date, a union, a constraint and a list gain less, since reading a
date costs what it did: Ruby 281 and 202 ms for 20,000, Python 134 and 88,
JavaScript 86 and 83.
