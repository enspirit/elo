#!/bin/bash

# Every function and operator on every kind of value, on every target that has
# lambdas. A fixture asserts the cases someone thought of; the reports that
# kept coming were the ones nobody did: an operand of a kind the function was
# not written for, reaching whatever the target's own operator does with it.
# This enumerates them instead. See matrix/compare.js for what must hold.
#
# SQL is absent: it has no lambda to hide an operand's type behind, so every
# call there is typed, and what it refuses is in sql-refusals.elo.

set -u

DIR="$(cd "$(dirname "$0")" && pwd)/matrix"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

node "$DIR/generate.js" "$WORK/matrix.json" || exit 1
node "$DIR/run.js" "$WORK/matrix.json" "$WORK/js.json" &
ruby "$DIR/run.rb" "$WORK/matrix.json" "$WORK/ruby.json" &
"${PYTHON_CMD:-python3}" "$DIR/run.py" "$WORK/matrix.json" "$WORK/python.json" &
wait
node "$DIR/compare.js" "$WORK/matrix.json" "$WORK/js.json" "$WORK/ruby.json" "$WORK/python.json"
