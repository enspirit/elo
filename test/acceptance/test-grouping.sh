#!/bin/bash

# Every operator inside every operator, on each side, on the four targets.
#
# The parentheses of an operand are written by the constructors, from how
# tightly each form binds. A fixture asserts the pairs someone thought of; a
# level that is wrong for a pair nobody thought of is a program that means
# something else on one target and nothing says so. This enumerates the pairs:
# each tree is written by the constructors and again fully parenthesised, and
# the target itself says whether the two answer the same. See grouping/.

set -u

DIR="$(cd "$(dirname "$0")" && pwd)/grouping"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

export PGHOST="${PGHOST:-localhost}" PGPORT="${PGPORT:-5432}" PGUSER="${PGUSER:-elo}"
export PGPASSWORD="${PGPASSWORD:-elo}" PGDATABASE="${PGDATABASE:-elo}"

node "$DIR/generate.js" "$WORK/cases.json" || exit 1
ANSWERS=("js=$WORK/js.json" "ruby=$WORK/ruby.json" "python=$WORK/python.json")
node "$DIR/run.js" "$WORK/cases.json" "$WORK/js.json" &
ruby "$DIR/run.rb" "$WORK/cases.json" "$WORK/ruby.json" &
"${PYTHON_CMD:-python3}" "$DIR/run.py" "$WORK/cases.json" "$WORK/python.json" &
if command -v psql >/dev/null 2>&1 && pg_isready -q -h "$PGHOST" -p "$PGPORT" 2>/dev/null; then
    node "$DIR/run-sql.js" "$WORK/cases.json" "$WORK/sql.json" &
    ANSWERS+=("sql=$WORK/sql.json")
else
    echo "  - sql: skipped, PostgreSQL is not available"
fi
wait
node "$DIR/compare.js" "$WORK/cases.json" "${ANSWERS[@]}"
