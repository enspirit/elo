# 0304 The reference sandboxes hold what they promise

Written by the independent analysis of PR 41 and applied from its patch
(`/mnt/project-files/pr41-security-analysis/sandboxes.patch`).

## Problems

* The answer crossed to the host as a value: a thousand references to one
  long string were gigabytes outside the heap cap, and the Ruby wrapper
  rebuilt with `Marshal` whatever object the child sent.
* Node: a `--max-old-space-size` of the host, on its command line or in
  `NODE_OPTIONS`, silently replaces the heap cap of a worker.
* Ruby: the child is a fork and ran the `at_exit` handlers of the host.
* The program saw the environment variables of the host; Python imported
  from the current directory.

## Fix

The answer crosses as JSON text of at most 10,000,000 characters, counted
while it is written. The Node worker checks its heap cap and refuses to run
without it. The Ruby child leaves with `exit!`. The environment is emptied
(the time zone stays), and Python runs with `-I`. The three smoke tests run
from `test-all.sh` (`test-sandboxes.sh`).

## Red first, as reported by its author

Node failed on the `toJSON` answer, with a host of 3.9 GB for the large
answer. Ruby failed on a Struct rebuilt by Marshal, a large answer, the
visible environment, and the host's `at_exit` running in the child. Python
failed on a large answer. The Node heap-cap check, the environment checks
on Node and Python and the browser change were not seen red separately;
the browser file has no committed test.
