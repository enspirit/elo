# 0340 The playground and the PostgreSQL sandbox contain a program

From the audits of 2.0-rc1. (0334 to 0339 are left to the work in progress on the
other findings.)

## Problems

* A link to the playground compiled and ran its program on the main thread of
  elo-lang.org, with a direct `eval`. A program of allowed steps froze the tab,
  and did so again at each later visit, as the page keeps the last program. An
  escape from Elo, if one was found, would have been a script on the site.
* The site loaded prettier and sql-formatter from esm.sh, unchecked, and had no
  content security policy.
* PostgreSQL sandbox: `set_config('role', 'none', true)` undid `SET LOCAL ROLE`,
  and the timeout likewise. `lo_creat` and `lo_from_bytea` could write. Another role
  with `CREATE` on `public` could add an `elo_int(integer)` that PostgreSQL
  prefers to the one of the prelude.

## Fix

* `web/src/sandbox/`: parsing, compiling, formatting and running happen in a worker,
  inside a frame without an origin (`web/public/sandbox.html`) whose policy
  has no network. A request is stopped after five seconds, by removing the frame.
  The page receives text. The exercises of Learn use it too.
* `Layout.astro` has a policy without `unsafe-eval`. The formatters are dependencies
  of the site, in its lockfile.
* `contrib/sandboxes/postgres/setup.sql`: a login role, limits set on the role,
  `set_config` and the large-object writers taken back, the prelude in a schema of
  its own.

A link still runs its program when it opens: it can do no more than take five
seconds of a thread of its own.

## Red first

* Browser: with the site as it was, the page did not answer for the six seconds it
  was given, after the link and at a later visit.
* PostgreSQL: with the old recipe, one expression read a table the role had no right
  to, as the admin, and `elo_int(21)` answered 666.

`web/test/` runs in Chrome, in a CI job of its own, and
`contrib/sandboxes/postgres/smoke-test.sh` with the acceptance tests.
