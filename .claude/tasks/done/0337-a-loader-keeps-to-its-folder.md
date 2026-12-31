# 0337 A loader keeps to its folder

## Problem

`nodeLoader(base)` took a folder and used it only to resolve the first path. An
import of `../secret`, of an absolute path or of a link out of the folder was
read. A host that gave the folder of its rules had reason to think that nothing
else was. A pipe named like a module made the compile wait forever.

## Fix

- With a base, the path a module really is at, links followed, has to be under it.
  A path that leaves the folder answers the same whether a file is there or not.
- Without a base nothing changes: `eloc` and `elo` import from `../`, as they
  should for whoever runs them.
- What is not a regular file is no module, with a base or without.

## What it breaks

A host that gives a base and imports from outside it. It gives the folder that
holds all its modules, and the `file` of the source.

## Known

The path is checked, then read. A process that swaps a link between the two is
not in the model: it can write in the folder. The recommendation for a source one
does not trust stays to give no loader.

## Checked

`host-api.unit.test.ts`: 8 of 10 new cases red (the 2 others say what must keep
working).
