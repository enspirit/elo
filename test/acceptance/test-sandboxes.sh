#!/bin/bash

# The reference sandboxes of contrib/, each by its own smoke test: a host copies
# them, so what they promise is checked where the rest is.
#
# Without NODE_OPTIONS: a --max-old-space-size there replaces the heap cap of
# the Node worker, which then refuses to run anything.

SANDBOXES="$(cd "$(dirname "$0")/../../contrib/sandboxes" && pwd)"
FAILED=0
env -u NODE_OPTIONS node "$SANDBOXES/node/smoke-test.js" || FAILED=1
env -u NODE_OPTIONS node "$SANDBOXES/browser/smoke-test.mjs" || FAILED=1
ruby "$SANDBOXES/ruby/run_elo.rb" || FAILED=1
python3 "$SANDBOXES/python/run_elo.py" || FAILED=1
"$SANDBOXES/postgres/smoke-test.sh" || FAILED=1
exit $FAILED
