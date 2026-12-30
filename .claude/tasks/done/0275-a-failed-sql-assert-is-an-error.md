# A failed SQL assert is an error

Left open by the independent review of PR 41: "A failed `assert` in SQL closes
the database connection. An untrusted formula can drop pooled connections at
will."

## The hole

`assert(c)` was `CASE WHEN c THEN TRUE ELSE (SELECT
pg_terminate_backend(pg_backend_pid())) END`. A session may always end itself,
so a formula of one line took a connection out of its host's pool each time it
ran, and the host saw "connection lost", not a failed assertion.

## The root cause

A pure SQL expression cannot raise. Before there was a prelude, ending the
session was the one way to make a failure visible, and the constructors of
0261 kept it as a form of its own (`terminateSession`). The prelude has raised
errors since: `assert` did not use it.

## The fix

`elo_assertion_failed(msg)` in the prelude raises, with the message of the
assertion, and answers BOOLEAN so that it stands in the `ELSE`. It is
VOLATILE, the only function of the prelude that is: the planner calls an
IMMUTABLE function on constants while it folds a branch that may never be
taken, which is what `elo_fail` does today in an `if` (seen while testing, not
changed here: `fail` in a branch also does not type in SQL, `CASE types void
and integer cannot be matched`).

`terminateSession` is removed from `sql-code.ts`: no constructor writes
`pg_terminate_backend`, and the replay list holds the attempt.

Hosts install the SQL prelude again.

## Seen red

`test-sql.sh`, "Failed assertions": four expressions, each selected in a
session that must report the error by its message and answer the next
statement. All four ended with `FATAL: terminating connection` before the
change.
