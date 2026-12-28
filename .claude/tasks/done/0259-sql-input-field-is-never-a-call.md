# 0259 — SQL: a field of the input is never a function call

## The report

0xYoung, follow-up to the incomplete fix c74f195 in 1.3.0: `_.ts_stat` compiles
to `$1.ts_stat`, and PostgreSQL runs a text `$1` as a query. From there the
input leaves the role the host set, and with a superuser login reaches a
command run by the server.

## The root cause

c74f195 refused `_.col.f` and kept `_.f` as `$1.f`, "a flat column is still a
column". It is one only when `$1` is bound as a row that has the column. The
emitter cannot know how the host binds `$1`. Quoting the name (0258) changes
nothing: `$1."ts_stat"` is the same call.

## The fix

`_.f` goes through the same read as a field of anything else:
`(to_jsonb($1) ->> 'f')`, cast when the input's type is declared. No emission
writes a member of `$1` any more, which a unit test asserts over several shapes.

## Red first

`SCALAR_PROBES` in `test/acceptance/test-sql.sh`, with `$1` bound as text,
float8, integer and jsonb: 8 of 8 red before, 8 of 8 green after. The row
probes still pass. Only SQL is affected: no other target has this notation.

## Breaking

A field of a row is read as text when the input's type is not declared.
