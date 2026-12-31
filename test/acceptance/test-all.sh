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
if ! node "$SCRIPTS_DIR/test-ruby-host.js"; then
    EXIT_CODE=1
fi
if ! node "$SCRIPTS_DIR/test-one-grammar.js"; then
    EXIT_CODE=1
fi

echo ""

# A declared input type accepts, converts and refuses the same on every target.
# No axis changes what it compiles: every program in it is typed.
echo "Declared Input Tests:"
if ! node "$SCRIPTS_DIR/test-declared-input.js"; then
    EXIT_CODE=1
fi

echo ""

# What PostgreSQL plans is as long as what Elo wrote.
echo "SQL Plan Tests:"
if ! node "$SCRIPTS_DIR/test-sql-plan.js"; then
    EXIT_CODE=1
fi

echo ""

# One timezone per program, whatever the timezone of the machine. The temporal
# fixtures run under two more than the one above; SQL is asked for its session
# timezone on its own, as libpq does not forward TZ. It is left out of the
# force-dynamic axis for the reason given for SQL above.
echo "Timezone Tests:"
if ! node "$SCRIPTS_DIR/test-timezone.js"; then
    EXIT_CODE=1
fi
TIMEZONE_LOG=$(mktemp)
for zone in America/Los_Angeles Pacific/Chatham; do
    for dir in "$TEST_DIR/stdlib/date" "$TEST_DIR/stdlib/datetime"; do
        [ -d "$dir" ] || continue
        for target in ruby js python sql; do
            [ "$target" = sql ] && [ -n "${ELO_FORCE_DYNAMIC:-}" ] && continue
            if TZ="$zone" PGOPTIONS="-c TimeZone=$zone" "$SCRIPTS_DIR/test-$target.sh" "$dir" >"$TIMEZONE_LOG" 2>&1; then
                echo "  ✓ $target, machine in $zone: $dir"
            else
                echo "  ✗ $target, machine in $zone: $dir"
                sed 's/^/      /' "$TIMEZONE_LOG"
                EXIT_CODE=1
            fi
        done
    done
done
rm -f "$TIMEZONE_LOG"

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
