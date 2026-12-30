#!/bin/bash

# Test SQL compilation - runs .expected.sql files using psql
# Recursively searches test/fixtures subdirectories
# Requires PostgreSQL to be running (docker compose up -d)

set -e

TEST_DIR="${1:-test/fixtures}"
ELOC="./bin/eloc"
SCRIPTS_DIR="$(cd "$(dirname "$0")" && pwd)"
FAILED=0
PASSED=0
SKIPPED=0

# PostgreSQL connection settings (for Docker)
PGHOST="${PGHOST:-localhost}"
PGPORT="${PGPORT:-5432}"
PGUSER="${PGUSER:-elo}"
PGPASSWORD="${PGPASSWORD:-elo}"
PGDATABASE="${PGDATABASE:-elo}"
export PGPASSWORD

# psql exits 0 after a SQL error unless ON_ERROR_STOP is set, so without this
# flag the only failure this script could see was a *failed assertion* —
# `assert` emitted pg_terminate_backend then, which dropped the connection and
# made psql exit 2. Invalid SQL — a syntax error, an unknown function, a type
# mismatch — was reported as a pass, which is exactly the failure a compiler
# test has to catch. It hid 26 fixtures; see KNOWN_INVALID below.
psql_run() {
    psql -v ON_ERROR_STOP=1 -h "$PGHOST" -U "$PGUSER" -d "$PGDATABASE" -t "$@"
}

# With ELO_OPTIMIZE=1, the fixture's .elo is recompiled with --optimize rather
# than read from its .expected file. Every fixture line is an assert, so running
# the corpus this way is the equivalence check for the annotated emission: it has
# to behave the same, not merely be smaller.
ELO_OPTIMIZE="${ELO_OPTIMIZE:-}"

# With ELO_FORCE_DYNAMIC=1, the fixture is recompiled with --force-dynamic:
# the opposite end of the same axis as --optimize. Every call then takes the
# runtime dispatcher, and the corpus has to answer exactly what it answers
# with the types known. Where the two have disagreed, the difference has
# been a security bug.
ELO_FORCE_DYNAMIC="${ELO_FORCE_DYNAMIC:-}"

# The code to run for one fixture.
emit() {
    local file=$1
    if [ -n "$ELO_FORCE_DYNAMIC" ]; then
        $ELOC -t sql --lines --timezone UTC --force-dynamic "${file%.expected.*}.elo" 2>/dev/null || true
    elif [ -n "$ELO_OPTIMIZE" ]; then
        # A line the checker reported on is emitted unannotated and exits 1;
        # that is the documented refusal, not a test failure.
        $ELOC -t sql --lines --timezone UTC --optimize "${file%.expected.*}.elo" 2>/dev/null || true
    else
        cat "$file"
    fi
}

# Files that require variables or always throw - cannot be executed standalone
SKIP_REQUIRE_VARS=("member-access" "variables" "fail")

# Under ELO_FORCE_DYNAMIC, fixtures whose dynamic emission does not yet agree
# with the typed one. Each is a to-do with a reason; see the file.
DIVERGENCES=()
if [ -n "$ELO_FORCE_DYNAMIC" ]; then
    while IFS= read -r line; do
        [[ -z "$line" || "$line" == \#* ]] && continue
        DIVERGENCES+=("$line")
    done < "$SCRIPTS_DIR/dynamic-divergences.txt"
fi

should_skip() {
    local file=$1
    local basename=$(basename "$file")
    for skip in "${DIVERGENCES[@]}"; do
        if [[ "$basename" == "$skip".* ]]; then
            echo "  ⊘ $basename (skipped - known dynamic divergence)"
            return 0
        fi
    done
    for skip in "${SKIP_REQUIRE_VARS[@]}"; do
        if [[ "$basename" == "$skip"* ]]; then
            echo "  ⊘ $basename (skipped - requires variables)"
            return 0
        fi
    done
    return 1
}

# Fixtures PostgreSQL rejects today. Every one of them was reported green for
# as long as this script ignored psql's errors, so the list is not a set of
# newly broken emissions — it is the backlog that the hole was hiding. Each
# entry names the task that owns the fix and the error it produces. An entry
# that starts passing is reported as a failure, so the list cannot go stale,
# and it must shrink to empty.
KNOWN_INVALID=(
)

is_known_invalid() {
    local relpath=$1
    local base="${relpath%.expected.sql}"
    local known
    for known in "${KNOWN_INVALID[@]}"; do
        if [ "$base" = "$known" ]; then
            return 0
        fi
    done
    return 1
}

# Run every non-empty line of a fixture as its own SELECT. Leaves the last
# statement attempted in $sql so the caller can replay it for the error.
run_file() {
    local file=$1
    while IFS= read -r line; do
        if [ -n "$line" ]; then
            sql="SELECT $line;"
            if ! echo "$sql" | psql_run >/dev/null 2>&1; then
                return 1
            fi
        fi
    done < <(emit "$file")
    return 0
}

# Check if PostgreSQL is available
if ! psql -h "$PGHOST" -U "$PGUSER" -d "$PGDATABASE" -c "SELECT 1" >/dev/null 2>&1; then
    echo "⚠ PostgreSQL not available - skipping SQL tests"
    echo "  Run 'docker compose up -d' to enable SQL testing"
    exit 0
fi

# The SQL target has a prelude too — elo_int, elo_data, elo_patch and the rest
# of the runtime helpers — and unlike the other three targets it cannot be
# prepended to the expression, because a pure SQL expression has nowhere to
# define a function. It is installed in the database instead, the same way a
# host deploying Elo to PostgreSQL has to.
#
# Every definition is CREATE OR REPLACE, so applying it on every run is
# idempotent and costs one connection.
if ! $ELOC --prelude-only -t sql | psql_run >/dev/null 2>&1; then
    echo "✗ could not install the SQL prelude (eloc --prelude-only -t sql)"
    $ELOC --prelude-only -t sql | psql_run >/dev/null || true
    exit 1
fi

# The sandbox recipe hosts are told to use — contrib/sandboxes/postgres/example.sql
# — wraps every evaluation in SET LOCAL statements, and those have to leave the
# prelude's helpers reachable. The recipe used to recommend `search_path = ''`,
# under which every type selector fails with "function elo_int does not exist":
# the compiler emits unqualified calls. Replay the recipe's own SET LOCALs around
# an expression that calls a helper, so a change to them cannot silently break
# the documented deployment. SET LOCAL ROLE is dropped: the restricted role is
# the host's to create, and search_path is what this asserts.
SANDBOX_SQL="$(cd "$(dirname "$0")/../.." && pwd)/contrib/sandboxes/postgres/example.sql"
if [ -f "$SANDBOX_SQL" ]; then
    settings=$(grep -E '^[[:space:]]*SET LOCAL' "$SANDBOX_SQL" | grep -v 'SET LOCAL ROLE')
    probe=$(printf 'BEGIN;\n%s\nSELECT elo_int(%s);\nCOMMIT;\n' "$settings" "'42'")
    if ! echo "$probe" | psql_run >/dev/null 2>&1; then
        echo "✗ the documented PostgreSQL sandbox recipe cannot reach the prelude"
        echo "  ($SANDBOX_SQL)"
        echo "$probe" | psql_run || true
        exit 1
    fi
fi

# The input row is `$1`, which no fixture can bind (fixtures run with no input,
# and member-access / variables are skipped for it). A field read through the row
# is probed here with the row as a composite parameter. A field of a field must
# not be a PostgreSQL function call on the column: `$1.title.ts_stat` runs the
# text of `title` as a query, and `$1.title.lo_create` is a call on it too.
# Each probe is either refused by the compiler (nothing reaches PostgreSQL) or
# must evaluate to TRUE on the row. `_.title` itself must still be the column.
ROW_PROBES=(
    "assert(_.title == 'select 1 as x')"
    "assert(isNull(_.title.ts_stat))"
    "assert(isNull(_.title.lo_create))"
)
row_probe() {
    local expr=$1 emitted
    if ! emitted=$($ELOC -t sql -e "$expr" 2>&1); then
        # A refusal names PostgreSQL in its message; any other failure is a bug.
        [[ "$emitted" == *"cannot be compiled to SQL"* ]]
        return
    fi
    printf 'BEGIN;\nCREATE TYPE elo_probe_row AS (title text);\nPREPARE elo_probe(elo_probe_row) AS SELECT %s;\nEXECUTE elo_probe(ROW(%s)::elo_probe_row);\nROLLBACK;\n' \
        "$emitted" "'select 1 as x'" | psql_run >/dev/null 2>&1
}
# The same read when the input is not a row at all. A host that binds `$1` as a
# text hands PostgreSQL `$1.name`, which is then name($1): `_.ts_stat` ran the
# input string as a query, and `_.lo_create`, `_.pg_sleep` or `_.length` are
# calls too. A field of a value that has no fields is null, as on the other
# targets, whatever the name. Each probe is `expression|input|type of $1` and
# must evaluate to TRUE.
SCALAR_PROBES=(
    "assert(isNull(_.ts_stat))|select 1 as x|text"
    "assert(isNull(_.lo_create))|1|text"
    "assert(isNull(_.length))|abc|text"
    "assert(isNull(_.upper))|abc|text"
    "assert(isNull(_.pg_sleep))|0|float8"
    "assert(isNull(_.abs))|-1|integer"
    "assert(isNull(_.query_to_xml))|select 1|text"
    "assert(_.title == 'a')|{\"title\": \"a\"}|jsonb"
)
scalar_probe() {
    local expr input type emitted
    IFS='|' read -r expr input type <<< "$1"
    emitted=$($ELOC -t sql -e "$expr" 2>/dev/null) || return 1
    printf "PREPARE elo_probe(%s) AS SELECT %s;\nEXECUTE elo_probe('%s');\n" \
        "$type" "$emitted" "$input" | psql_run >/dev/null 2>&1
}
echo "Scalar-input probes:"
for probe in "${SCALAR_PROBES[@]}"; do
    if scalar_probe "$probe"; then
        echo "  ✓ ${probe%%|*} [${probe##*|}]"
    else
        echo "  ✗ ${probe%%|*} [${probe##*|}]"
        ((FAILED++)) || true
    fi
done

echo "Input-row probes:"
for expr in "${ROW_PROBES[@]}"; do
    if row_probe "$expr"; then
        echo "  ✓ $expr"
    else
        echo "  ✗ $expr"
        ((FAILED++)) || true
    fi
done

# The same reads compiled with the input's type declared (--optimize and
# --input-type), which selects another emitter. The declaration says what the
# fields are, not how the host binds `$1`: a row of a table and a jsonb value
# must both answer. The declared path wrote `$1->>'n'`, which has no meaning on
# a row. A datetime of the row is an instant: its hour does not follow the
# time zone of the session, which the row probe sets to Tokyo.
DECLARED_PROBES=(
    "assert(_.n * 2 == 19)"
    "assert(_.title == 'a')"
    "assert(upper(_.title) == 'A')"
    "assert(_.n > 9)"
    "assert((let x = _ in x.n) * 2 == 19)"
    "assert((let x = _ in x.title) == 'a')"
    "assert(_.at == D2024-01-15T08:00:00Z)"
    "assert(hour(_.at) == 8)"
)
declared_probe() {
    local expr=$1 binding=$2 emitted
    emitted=$($ELOC -t sql --timezone UTC --optimize --input-type '{title: String, n: Float, at: Datetime}' -e "$expr" 2>/dev/null) || return 1
    if [ "$binding" = row ]; then
        printf 'BEGIN;\nSET LOCAL TIME ZONE %s;\nCREATE TYPE elo_probe_row AS (title text, n numeric, at timestamptz);\nPREPARE elo_probe(elo_probe_row) AS SELECT %s;\nEXECUTE elo_probe(ROW(%s, 9.5, %s)::elo_probe_row);\nROLLBACK;\n' \
            "'Asia/Tokyo'" "$emitted" "'a'" "'2024-01-15T10:00:00+02:00'" | psql_run >/dev/null 2>&1
    else
        printf "PREPARE elo_probe(jsonb) AS SELECT %s;\nEXECUTE elo_probe('%s');\n" \
            "$emitted" '{"title": "a", "n": 9.5, "at": "2024-01-15T10:00:00+02:00"}' | psql_run >/dev/null 2>&1
    fi
}
echo "Declared-input probes:"
for expr in "${DECLARED_PROBES[@]}"; do
    for binding in row jsonb; do
        if declared_probe "$expr" "$binding"; then
            echo "  ✓ $expr [$binding]"
        else
            echo "  ✗ $expr [$binding]"
            ((FAILED++)) || true
        fi
    done
done

# A list declared in the input. The read of a field is text, and PostgreSQL has
# no CARDINALITY, UNNEST or ANY of a text: every one of these was refused. A
# declared list field is read as the array it is, of the type of its elements,
# whether the host binds a row with array columns or a jsonb value.
LIST_PROBES=(
    "assert(length(_.tags) == 2)"
    "assert(_.tags == ['a', 'b'])"
    "assert(join(_.tags, '-') == 'a-b')"
    "assert(contains(_.tags, 'b'))"
    "assert(first(_.tags) == 'a')"
    "assert(_.tags + ['c'] == ['a', 'b', 'c'])"
    "assert(reverse(_.tags) == ['b', 'a'])"
    "assert(sum(_.nums) == 6)"
    "assert(at(_.nums, 1) + 1 == 3)"
    "assert(max(_.nums) == 3)"
    "assert(length(_.none) == 0)"
    "assert(_.flags == [true, false])"
    "assert(isNull(_.absent))"
)
list_probe() {
    local expr=$1 binding=$2 emitted
    emitted=$($ELOC -t sql --optimize --input-type '{tags: [String], nums: [Int], none: [String], flags: [Bool], absent: [Int]}' -e "$expr" 2>/dev/null) || return 1
    if [ "$binding" = row ]; then
        printf 'BEGIN;\nCREATE TYPE elo_probe_row AS (tags text[], nums integer[], none text[], flags boolean[]);\nPREPARE elo_probe(elo_probe_row) AS SELECT %s;\nEXECUTE elo_probe(ROW(ARRAY[%s], ARRAY[1, 2, 3], ARRAY[]::text[], ARRAY[TRUE, FALSE])::elo_probe_row);\nROLLBACK;\n' \
            "$emitted" "'a', 'b'" | psql_run 2>&1 | grep -q ERROR && return 1
    else
        printf "PREPARE elo_probe(jsonb) AS SELECT %s;\nEXECUTE elo_probe('%s');\n" \
            "$emitted" '{"tags": ["a", "b"], "nums": [1, 2, 3], "none": [], "flags": [true, false]}' | psql_run 2>&1 | grep -q ERROR && return 1
    fi
    return 0
}
echo "Declared-list probes:"
for expr in "${LIST_PROBES[@]}"; do
    for binding in row jsonb; do
        if list_probe "$expr" "$binding"; then
            echo "  ✓ $expr [$binding]"
        else
            echo "  ✗ $expr [$binding]"
            ((FAILED++)) || true
        fi
    done
done

# `fail` in a branch that is not taken. It was typed VOID, so the CASE around it
# was: `if _.title == 'a' then 'yes' else fail('no')` answered an empty value
# instead of 'yes', and a number in the other branch did not compile. Each
# probe is `expression@expected`: TRUE, or `raises` when the failing branch is
# the one taken. The input row is (title 'a', n 9.5).
FAIL_PROBES=(
    "(if _.title == 'a' then 'yes' else fail('no')) == 'yes'@true"
    "(if _.title == 'a' then 1 else fail('no')) == 1@true"
    "(if _.title == 'b' then fail('no') else 'yes') == 'yes'@true"
    "(if _.title == 'b' then fail('no') else 2) == 2@true"
    "(_.title | fail('missing')) == 'a'@true"
    "(_.n | fail('missing')) == 9.5@true"
    "(if _.title == 'b' then 'yes' else fail('no')) == 'yes'@raises"
    "(if _.title == 'a' then fail('no') else 2) == 2@raises"
    "(_.absent | fail('missing')) == 'a'@raises"
    "(if _.title == 'a' then 'yes' else (let m = 'no' in fail(m))) == 'yes'@true"
    "(if _.title == 'a' then 1 else (let m = 'no' in fail(m))) == 1@true"
    "(if _.title == 'b' then 1 else (let m = 'no' in fail(m))) == 1@raises"
    "((_.title | fail('missing')) | fail('missing')) == 'a'@true"
    "(_.absent | _.title | fail('missing')) == 'a'@true"
    "('a' | fail('missing')) == 'a'@true"
)
fail_probe() {
    local expr expected emitted out
    IFS='@' read -r expr expected <<< "$1"
    emitted=$($ELOC -t sql --optimize --input-type '{title: String, n: Float, absent: String}' -e "$expr" 2>/dev/null) || return 1
    out=$(printf "PREPARE elo_probe(jsonb) AS SELECT %s;\nEXECUTE elo_probe('%s');\n" \
        "$emitted" '{"title": "a", "n": 9.5}' | psql_run -At 2>&1)
    if [ "$expected" = raises ]; then
        [[ "$out" == *"ERROR:  no"* || "$out" == *"ERROR:  missing"* ]]
    else
        [[ "$out" == *$'\n't ]]
    fi
}
echo "Fail probes:"
for probe in "${FAIL_PROBES[@]}"; do
    if fail_probe "$probe"; then
        echo "  ✓ ${probe%%@*} [${probe##*@}]"
    else
        echo "  ✗ ${probe%%@*} [${probe##*@}]"
        ((FAILED++)) || true
    fi
done

# Find all .expected.sql files recursively
while IFS= read -r -d '' file; do
    if should_skip "$file"; then
        ((SKIPPED++)) || true
        continue
    fi

    # Get relative path for display
    relpath="${file#$TEST_DIR/}"

    if is_known_invalid "$relpath"; then
        if run_file "$file"; then
            echo "  ✗ $relpath (now valid SQL - drop it from KNOWN_INVALID)"
            ((FAILED++)) || true
        else
            echo "  ⊘ $relpath (known invalid SQL)"
            ((SKIPPED++)) || true
        fi
        continue
    fi

    if run_file "$file"; then
        echo "  ✓ $relpath"
        ((PASSED++)) || true
    else
        echo "  ✗ $relpath"
        ((FAILED++)) || true
        echo "$sql" | psql_run || true
    fi
done < <(find "$TEST_DIR" -type f -name "*.expected.sql" -print0 | sort -z)

# What must be refused. `assertFails` is `TRUE` on this target, because a SQL
# expression cannot catch an error, so no fixture can assert a refusal here:
# for as long as that was the only place to write one, nothing checked that
# PostgreSQL refuses what the other targets refuse. Each line of
# sql-refusals.elo is an expression that the compiler must refuse, or that
# must raise when it is selected.
REFUSALS="$(dirname "$0")/sql-refusals.elo"
echo "Refusals:"
while IFS= read -r expr; do
    [[ -z "$expr" || "$expr" == \#* ]] && continue
    if emitted=$($ELOC -t sql -e "$expr" 2>/dev/null) \
        && echo "SELECT $emitted;" | psql_run >/dev/null 2>&1; then
        echo "  ✗ $expr (not refused)"
        ((FAILED++)) || true
    else
        echo "  ✓ $expr"
        ((PASSED++)) || true
    fi
done < "$REFUSALS"

# A failed assertion is an error of the statement, as on the other targets,
# and the session goes on. It ended the session, so that a formula could drop
# the connections of a pool one by one. Each case is selected in a session
# that must still answer afterwards, and must say why it failed.
echo "Failed assertions:"
while IFS='|' read -r expr message; do
    [[ -z "$expr" ]] && continue
    emitted=$($ELOC -t sql -e "$expr" 2>/dev/null) || true
    out=$(printf 'SELECT %s;\nSELECT 4242;\n' "$emitted" | psql -h "$PGHOST" -U "$PGUSER" -d "$PGDATABASE" -t 2>&1) || true
    if [[ "$out" == *"ERROR:  $message"* && "$out" == *4242* ]]; then
        echo "  ✓ $expr"
        ((PASSED++)) || true
    else
        echo "  ✗ $expr (wanted the error '$message' and a session that goes on): $(echo "$out" | head -1)"
        ((FAILED++)) || true
    fi
done <<'CASES'
assert(1 == 2)|Assertion failed
assert(1 == 2, 'one is not two')|one is not two
assert(not (1 < 2))|Assertion failed
if 1 < 2 then assert(2 < 1, 'taken') else true|taken
CASES

echo "SQL: $PASSED passed, $FAILED failed, $SKIPPED skipped"

if [ $FAILED -gt 0 ]; then
    exit 1
fi
