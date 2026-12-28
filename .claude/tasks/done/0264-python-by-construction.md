# 0264 — Python that cannot be written wrong

## Why

The last target of 0261, 0262 and 0263. With it, no compiler of Elo writes its
target as text.

## What

* `src/compilers/python-code.ts`, on the kit of `code.ts`. Functions
  (`len`, `math.floor`, `_elo_dt`, …), methods and attributes are closed
  lists: `eval`, `exec`, `getattr`, `__import__`, `open` and every dunder have
  no spelling. A helper is called by a name the prelude defines. A subscript
  exists only inside fixed shapes (`reversedOf`, `slice`, `elementOfAny`,
  `letBlock`), never as `x[k]` on a key of the program.
* `src/bindings/python.ts` and `src/compilers/python.ts` hold no Python text.
* The helpers that wrote code as text (`simpleBinaryOp`, `helperCall`,
  `fnCall`, `methodCall`, `unaryMethod`, `rubyMethod`, `identity`,
  `prefixSign` in `src/stdlib.ts`, `textCode` in `_emit.ts`) have no user left
  and are removed: there is no string-typed way to emit any more.

## What the port found

No bug. `extract` was the one place that quoted on its own: the pattern
between single quotes with two escapes, the field names between double quotes
with none. Both were safe only because of what `src/extract.ts` does before
them (it escapes line breaks in the pattern and refuses a field that is not an
identifier), which is the kind of safety at a distance this work removes. The
pattern is now a string literal like any other, and the fields are checked
again where they are written.

## Proof that nothing else changed

Every expected output regenerated. The lines that differ are the `extract`
ones (`re.search('…'` is now `re.search("…"`), and the five of
`lambda-invocation.expected.py` (`kApply(f, )` is now `kApply(f)`). Python
acceptance is green plain, optimized and forced-dynamic.

## Tests

A row in `code-contract.unit.test.ts`; `python-code.unit.test.ts` for what is
particular to Python. The `ast` gate stays as the independent check.
