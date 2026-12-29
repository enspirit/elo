# SQL: the host says what its columns are

## The problem

"Known and not fixed" since 0276: a name the program does not bind is emitted
as a quoted name, which PostgreSQL resolves in the host's query. The name of a
table or of an alias there is the whole row. The compiler does not know the
query, so nothing it writes can mean "a column and nothing else".

## The fix

The host declares its columns: the option `columns` of `compileToSQL`, and
`--columns a,b,c` on `eloc`. With it, a free name that is not one of them is
refused when it is compiled, and the error names it and what was declared.
A column wins over a table of the same name in PostgreSQL, so a declared name
is a column whenever the declaration is true.

Without the option nothing changes: any name compiles, and
`running-safely.astro` says to declare the columns or select from a view.

## Red first

`sql.unit.test.ts`, "refuses a free name that is not a column the host
declared": red before (the option did not exist and `users` compiled), and the
CLI test with it.

## Left to decide

Whether a free name without declared columns should be refused: it would close
this by construction and break every host that puts expressions in a query
today without declaring anything. Asked.
