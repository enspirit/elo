#!/bin/bash

# Local acceptance tests - orchestrates testing across all target languages
# Runs .expected.{ruby,js,sql} files using language-specific test scripts

set -e

TEST_DIR="${1:-test/fixtures}"
SCRIPTS_DIR="$(cd "$(dirname "$0")" && pwd)"

echo "Running local acceptance tests..."
echo ""

# Test Ruby
echo "Ruby Tests:"
if ! "$SCRIPTS_DIR/test-ruby.sh" "$TEST_DIR"; then
    EXIT_CODE=1
fi

echo ""

# Test JavaScript
echo "JavaScript Tests:"
if ! "$SCRIPTS_DIR/test-js.sh" "$TEST_DIR"; then
    EXIT_CODE=1
fi

echo ""

# Test SQL
echo "SQL Tests:"
# SQL is excluded from the force-dynamic axis, and not as a concession.
# PostgreSQL resolves operators by the static types of their operands, so an
# all-`any` compilation leaves it with nothing to resolve on: 19 fixtures fail
# with "could not choose a best candidate operator". That is PostgreSQL
# refusing an under-specified query, not Elo's dynamic path disagreeing with
# its typed one — and SQL has no lambdas, so no Elo program can reach an
# `any` operand there in the first place. The axis asks a question SQL cannot
# be asked.
if [ -n "${ELO_FORCE_DYNAMIC:-}" ]; then
    echo "  ⊘ skipped - SQL resolves operators by static type; see test-all.sh"
elif ! "$SCRIPTS_DIR/test-sql.sh" "$TEST_DIR"; then
    EXIT_CODE=1
fi

echo ""

# Test Python
echo "Python Tests:"
if ! "$SCRIPTS_DIR/test-python.sh" "$TEST_DIR"; then
    EXIT_CODE=1
fi

echo ""

# Failure structure across targets. Not fixture-driven: a fixture assertion
# cannot see a failure's kind, because Elo cannot either.
echo "Failure Structure Tests:"
if ! "$SCRIPTS_DIR/test-failures.sh"; then
    EXIT_CODE=1
fi

echo ""

# Every function on every kind of value, with nothing known about the operands.
echo "Matrix Tests:"
if ! "$SCRIPTS_DIR/test-matrix.sh"; then
    EXIT_CODE=1
fi

echo ""

# Every operator inside every operator: the parentheses the constructors write.
echo "Grouping Tests:"
if ! "$SCRIPTS_DIR/test-grouping.sh"; then
    EXIT_CODE=1
fi

echo ""

# Resource bounds that must be observed running, not read. A bound that the
# emitted code does not reach is only visible by executing it under a budget.
echo "Resource Bound Tests:"
if ! node "$SCRIPTS_DIR/test-round-bound.js"; then
    EXIT_CODE=1
fi
if ! node "$SCRIPTS_DIR/test-search-bound.js"; then
    EXIT_CODE=1
fi
if ! node "$SCRIPTS_DIR/test-runtime-limits.js"; then
    EXIT_CODE=1
fi
if ! node "$SCRIPTS_DIR/test-value-walk.js"; then
    EXIT_CODE=1
fi
if ! node "$SCRIPTS_DIR/test-host-decimals.js"; then
    EXIT_CODE=1
fi
if ! node "$SCRIPTS_DIR/test-host-values.js"; then
    EXIT_CODE=1
fi

echo ""

echo "Sandbox Tests:"
if ! "$SCRIPTS_DIR/test-sandboxes.sh"; then
    EXIT_CODE=1
fi

echo ""

# The shape of the emitted Ruby, not its answer. A fixture assertion says the
# program computed the right thing; this says it is written in the sub-grammar
# of Ruby that Elo is allowed to emit — no backticks, no host variables, no
# interpolation that is not the compiler's own prose. It is here rather than in
# the unit suite because it needs Ripper, which needs ruby. The JavaScript
# counterpart runs in the unit and integration suites, which need no
# interpreter.
echo "Emitted Grammar Tests:"
if ! "$SCRIPTS_DIR/gate-grammar.sh" "$TEST_DIR"; then
    EXIT_CODE=1
fi

echo ""

exit ${EXIT_CODE:-0}
