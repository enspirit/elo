-- PostgreSQL sandbox for compiled Elo: what an admin runs once, in the database
-- that evaluates the expressions.
--
--   psql -v ON_ERROR_STOP=1 "$DATABASE_URL" -f setup.sql
--   eloc --prelude-only -t sql | PGOPTIONS='-c search_path=elo' psql -v ON_ERROR_STOP=1 "$DATABASE_URL"
--
-- Run the second line again after each upgrade of Elo.

BEGIN;

-- The helpers of Elo live in a schema of their own, where nobody but the admin
-- creates anything. The emitted SQL calls them by their bare names, so in a
-- schema where another role may create functions, that role could add one that
-- PostgreSQL prefers (`elo_int(integer)` for a call on an integer), and it would
-- run in your queries.
CREATE SCHEMA elo;

-- Evaluate as this role by logging in as it. After a SET ROLE, the session
-- remains the one of the role that connected, and can go back to it.
-- Give it a password with \password elo_readonly.
CREATE ROLE elo_readonly LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;
GRANT USAGE ON SCHEMA elo TO elo_readonly;

-- What its sessions start with: a limit on time, one on the memory of a sort, no
-- writing, and the helpers of Elo as the only names it finds unqualified. Write
-- your own tables with their schema: public.orders.
ALTER ROLE elo_readonly SET statement_timeout = '1000ms';
ALTER ROLE elo_readonly SET work_mem = '16MB';
ALTER ROLE elo_readonly SET default_transaction_read_only = on;
ALTER ROLE elo_readonly SET search_path = elo;

-- Then what your expressions must read, and nothing else:
--   GRANT SELECT ON public.orders TO elo_readonly;

-- PostgreSQL lets every role call these. The first undoes the limits above from
-- inside a query. The others write, and before PostgreSQL 16 they do so in a
-- read-only transaction too. If another role of this database needs one, grant
-- it to that role.
REVOKE EXECUTE ON FUNCTION
  set_config(text, text, boolean),
  lo_creat(integer), lo_create(oid), lo_from_bytea(oid, bytea),
  lo_open(oid, integer), lowrite(integer, bytea), lo_put(oid, bigint, bytea),
  lo_truncate(integer, integer), lo_truncate64(integer, bigint), lo_unlink(oid)
FROM PUBLIC;

COMMIT;
