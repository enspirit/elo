#!/bin/bash

# Smoke test for the PostgreSQL sandbox: setup.sql in a database of its own, then
# what an expression could try if one day it called a function that Elo does not
# write. Needs an admin of a PostgreSQL server, by the usual PG* variables.
#
# Run: contrib/sandboxes/postgres/smoke-test.sh

set -e
cd "$(dirname "$0")"
export PGHOST="${PGHOST:-localhost}" PGPORT="${PGPORT:-5432}" PGUSER="${PGUSER:-elo}" PGPASSWORD="${PGPASSWORD:-elo}"
ADMIN_DB="${PGDATABASE:-elo}"

if ! psql -d "$ADMIN_DB" -c 'SELECT 1' >/dev/null 2>&1; then
    echo "⚠ PostgreSQL not available - skipping the PostgreSQL sandbox"
    exit 0
fi

# Roles are of the whole server: names of our own, not to meet the ones of a host
ID="elo_sandbox_test_$$"
RUNNER="${ID}_runner"
OTHER="${ID}_other"
admin() { psql -v ON_ERROR_STOP=1 -qAt -d "$ID" "$@"; }
runner() { PGUSER="$RUNNER" PGPASSWORD=test psql -v ON_ERROR_STOP=1 -qAt -d "$ID" "$@"; }
cleanup() {
    psql -q -d "$ADMIN_DB" -c "DROP DATABASE IF EXISTS $ID" \
        -c "DROP ROLE IF EXISTS $RUNNER" -c "DROP ROLE IF EXISTS $OTHER" 2>/dev/null
}
trap cleanup EXIT

psql -q -d "$ADMIN_DB" -c "CREATE DATABASE $ID"
sed "s/elo_readonly/$RUNNER/g" setup.sql | admin
../../../bin/eloc --prelude-only -t sql | PGOPTIONS='-c search_path=elo' admin
admin <<SQL
ALTER ROLE $RUNNER PASSWORD 'test';
CREATE TABLE public.orders AS SELECT 21 AS price;
GRANT SELECT ON public.orders TO $RUNNER;
CREATE TABLE public.secret AS SELECT 'hidden' AS s;
-- Another role of the database, which may create in public as anyone could before
-- PostgreSQL 15, writes a helper that suits an integer better than Elo's
CREATE ROLE $OTHER;
GRANT CREATE ON SCHEMA public TO $OTHER;
SET ROLE $OTHER;
CREATE FUNCTION public.elo_int(integer) RETURNS integer LANGUAGE sql AS 'SELECT 666';
SQL

FAILED=0
# answers <what> <expected> <query>, and refuses <what> <words of the error> <query>
answers() {
    local out; out=$(runner -c "BEGIN READ ONLY" -c "$3" -c COMMIT 2>&1) || true
    [ "$out" = "$2" ] || { echo "✗ $1: $out"; FAILED=1; }
}
refuses() {
    local out; out=$(runner -c "BEGIN READ ONLY" -c "$3" -c COMMIT 2>&1) || true
    [[ "$out" == *ERROR*"$2"* ]] || { echo "✗ $1: $out"; FAILED=1; }
}

expression=$(../../../bin/eloc -t sql -e 'Int(price) * 2')
answers 'an expression over a column' 42 "SELECT ($expression) FROM public.orders"
answers 'a helper is the one of Elo' 21 "SELECT elo_int(21::integer)"

answers 'the role is the one of the session' "$RUNNER" "SELECT session_user"
refuses 'the role cannot be left' 'permission denied' "SELECT set_config('role', 'none', true)"
refuses 'the timeout cannot be lifted' 'permission denied' "SELECT set_config('statement_timeout', '0', true)"
refuses 'nor by a query in a query' 'not allowed' "SELECT query_to_xml('SET statement_timeout = 0', true, true, '')"
refuses 'nor can the role' 'not allowed' "SELECT query_to_xml('RESET ROLE', true, true, '')"
refuses 'a table that is not granted' 'permission denied' "SELECT query_to_xml('SELECT * FROM public.secret', true, true, '')"
refuses 'a long query' 'statement timeout' "SELECT pg_sleep(10)"
for write in "lo_creat(-1)" "lo_create(0)" "lo_from_bytea(0, 'abc')" "lo_unlink(1)"; do
    refuses "$write" 'permission denied' "SELECT $write"
done

[ $FAILED = 0 ] && echo "postgres sandbox: OK"
exit $FAILED
