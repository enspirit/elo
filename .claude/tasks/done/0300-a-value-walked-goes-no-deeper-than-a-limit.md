# 0300 A value walked goes no deeper than a limit

## Problem

The nesting limits of 0293 are about what is written inside what. The names
of one `let` are not nested: `let a0 = [1], a1 = [a0], ... a1200 = [a1199]`
is 20,000 characters and a value 1,200 levels deep. The walks of 0290 call
themselves per level, so `==`, `String`, `deepMerge`, `contains` and `unique`
on such a value ended in the host's own stack error: `RangeError` on
JavaScript, `SystemStackError` on Ruby (not a `StandardError`: a bare
`rescue` does not catch it), `RecursionError` on Python. The security page
says a run answers a value or an Elo failure.

## Fix

A limit `maxValueDepth`, default 100, written into the helpers. The counter
of a walk is `[values, depth]`. `kDown` / `k_down` adds a level and refuses
past the limit; the four helpers that call themselves (`kEq`, `kKey`,
`kDeepMerge`, `kString`, and the same on Ruby and Python) call it on entry
and undo it in a `finally` / `ensure`. `kResult` does not recurse: it keeps
the depth beside each value it has yet to read, and refuses the same way.

The check of a value against a type is not concerned: it goes as deep as
the type, which `maxTypeDepth` holds.

## Red first

`test/acceptance/test-value-walk.js`: 24 red before, 8 per target on
JavaScript, Ruby and Python. `limits.unit.test.ts`: the default, lowered and
raised over five walks.

## Not done

SQL holds a value as jsonb and its own functions walk it.
