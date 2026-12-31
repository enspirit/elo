# PostgreSQL sandbox

For programs you trust: the SQL target is not for the others, see
<https://elo-lang.org/running-safely>.

1. An admin runs [`setup.sql`](./setup.sql) once, in the database that evaluates
   the expressions, and installs the prelude with the command at its top. Run
   that command again after each upgrade of Elo.
2. The host **logs in** as `elo_readonly` and evaluates as
   [`example.sql`](./example.sql) shows.

- **Role**: a login role that reads only the tables you grant it. After a
  `SET ROLE` from another role, a query can go back to that one with
  `set_config('role', 'none', true)`.
- **Prelude**: in the schema `elo`, where only the admin creates functions, and
  which is alone on the `search_path`. In a schema where another role may create
  functions, PostgreSQL can prefer that role's `elo_int` to Elo's. Write your own
  tables with their schema, `public.orders`.
- **Time and memory**: `statement_timeout`, and `work_mem`, which caps a sort and
  not a query. `setup.sql` sets them on the role, and takes `set_config` back from
  `PUBLIC`, since a query could lift them with it. **This changes the database for
  every role**: grant it to the ones that use it, such as PostgREST's, or give Elo
  a database of its own.
- **Writes**: a read-only transaction, and no function that writes large objects.
- **Inputs**: bind as `$1`, … (jsonb or columns); never splice values into the
  SQL text.

Smoke test: `./smoke-test.sh`, with an admin of a server in the `PG*` variables.
