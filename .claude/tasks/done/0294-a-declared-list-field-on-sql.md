# SQL: a declared list field of the input is a list

## The problem

"Known and not fixed" since 0283: `length(_.tags)`, with `tags: [String]`
declared, compiled to `CARDINALITY(to_jsonb($1)->>'tags')`. The read of a field
is text, and PostgreSQL has no CARDINALITY, UNNEST, ANY or `||` of a text and
an array: every list function on a declared list field was refused by the
database.

## Red first

"Declared-list probes" of `test-sql.sh`, 13 expressions, each with the input
bound as a row with array columns and as jsonb: 24 of 26 red (the two green
read an absent field).

## The fix

A field whose declared type is a list of String, Int, Float, Bool or Date is
read with `elo_list(to_jsonb(x) #> path)`, cast to the array of its elements'
type. `elo_list` is in the prelude: the texts of the elements of a JSON
array, NULL for an absent or null field, and a failure for a value that is not
a list. A list of records, of lists or of datetimes is read as before.
