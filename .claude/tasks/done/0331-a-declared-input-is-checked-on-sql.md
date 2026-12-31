# 0331 A declared input is checked on SQL

Reported by two of the audits made before the bounty reopens. SQL is out of the
bounty for programs that are not trusted, and in for a trusted program run on
arbitrary data. The type of the input is what stands between the two.

On SQL `--input-type T` only chose the casts of PostgreSQL. `{age: Int(i | i >=
18)}` lost its constraint without a word, `'yes'` was a Bool, `'0x10'` an Int,
`'NaN'` a Float, a missing field null, and an undeclared one went through.

`_` is now `elo_input($1, T)`, a function of the prelude that is given the type
as data and answers what the schemas of the other targets answer: the same
grammars, the same conversions, the same paths. It is IMMUTABLE and written in
place, so PostgreSQL computes it once when it plans a query with the input
bound: a filter over 300,000 rows takes 0.40 s, where it took 0.57 with the
casts. Under a generic plan it is read again for each row, and the same filter
takes 14 s. `--trust-input` is the emission of before.

A constraint is a program, and the prelude runs none: `EXECUTE` is what it must
never hold. So a type with a constraint is refused when compiling to SQL. It
could be compiled for a field reached through records only, not in a list, a
union or `...`, and one rule is simpler than two.

Red first: 57 of the 81 cases of `test-declared-input.js` on SQL, the 5
constraints, and 2 of the 9 ways `$1` is bound. The 81 cases pass on
JavaScript, Ruby and Python, before and after.

Two tests of `test-sql.sh` declared a field that was not in their input. It is
now declared `:?`.
