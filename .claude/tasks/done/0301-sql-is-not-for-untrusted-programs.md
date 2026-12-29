# 0301 The SQL target is not for untrusted programs

## Decision

Bernard, 2026-12-29: "Given the current state of knowledge, I'd advise
against using the SQL compiler on non trusty programs. That settles SQL once
for all."

## Why

The resource sandbox of the other targets is a process with a memory ceiling
that the host kills. A query runs inside the database server. PostgreSQL has
no memory ceiling per query (`work_mem` is per sort or hash, and not about
what an expression builds), Elo bounds each operation and not what a query
holds at once, and a backend killed for memory makes PostgreSQL restart and
drop every connection.

## Done

Said on the security page, at the head of the PostgreSQL section of the
running-safely guide, in the README and in the changelog. No code changes:
the hardening of the SQL target stays. A budget per run on SQL is no longer
an open decision.
