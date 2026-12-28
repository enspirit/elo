# 0261 — SQL that cannot be written wrong

## Why

"This is not the kind of harness I'm looking for. I would strongly prefer the
parser and compiler to be safe enough to avoid dangerous outputs by
construction."

A gate checks the emissions the tests produce. It says nothing about a
program no fixture holds, and that is where every report came from. The cause
is upstream of any check: each emitter built SQL by gluing strings, a string
can hold anything, so each emitter had to be right on its own.

## What

* `src/compilers/sql-code.ts`: the type `Sql` and the only functions that make
  one. Each writes one form of expression from operands that are `Sql` already
  and from names in closed lists (functions, operators, types, keywords, date
  parts, the aliases of a subquery). The type is nominal, and the constructors
  check their names at run time too, so neither a cast nor a JavaScript caller
  gets text through.
* The walk (`_emit.ts`) is generic in what a target's code is. JavaScript, Ruby
  and Python keep `string`; SQL is `Sql`. The three things the walk wrote
  itself (a number, parentheses, the operand check) are asked of the target.
* `src/bindings/sql.ts` and `src/compilers/sql.ts` contain no SQL text. The
  compiler's entry point is the one place an `Sql` becomes a string.
* What this makes unsayable, not refused: a field of an expression
  (`$1.ts_stat`), a function outside the list, a keyword value outside the
  list, a LIKE against data, a string constant written by hand.

## Proof that nothing else changed

Every expected output of every target regenerated: 1,089 of the 1,101 SQL lines
are byte-identical, and none of the JavaScript, Ruby and Python ones moved. The
12 that changed are the patterns of `extract`, which were quoted by hand
(`'\#…'`) and are now written like every other constant (`E'\\#…'`).

## Tests

* `sql-code.unit.test.ts`: a value cannot be forged; every exported constructor
  is called with hostile text in every position and must refuse it or write it
  inside a constant or a quoted name (this found the constructors that only the
  type protected, before they were given their lists); the emitters hold no
  cast round the type.
* The prelude, which the constructors do not cover, is enumerated in
  `sql-prelude-consistency.unit.test.ts`: only `elo_*` PL/pgSQL functions and
  a closed list of what their bodies call. A gate on the emitted SQL, with
  PostgreSQL's parser as a dev dependency, was written first and dropped: the
  constructors make it a second check of one file, not worth the dependency.

## Would it have stopped the past bugs

"You need to demonstrate that this strategy would have caught a class of
security bugs on SQL."

`test/unit/sql-replay.unit.test.ts` replays every SQL security bug of this
repository's history: 15 of them, from the six AST-API injections of fb57dd3 to
`$1.ts_stat`. Each case holds the vulnerable line as it was, from the commit
that fixed it, and is type-checked by the TypeScript compiler inside an SQL
emitter.

* As written, none builds: text is not `Sql`.
* Rewritten with the constructors by a careless author, each is either
  impossible to say — no `field`, no `'.'` or `LIKE` operator, no `REPEAT`,
  `REGEXP_REPLACE` or `current_user` in the lists, a pattern that must be the
  compiler's — and refused again when forced past the type; or it builds and
  comes out harmless, because the one writer of constants and the one checker
  of names are inside the constructor (`typedConstant`, `jsonObject`,
  `column`, `letChain`, `pathArray`, `num`, `sign`).

Four past reports are listed there as **not** stopped by this, with what does
stop them: the compiler hang on nested `patch`, the selectors that read more
than Elo's grammar, the unbounded `patch` index, and a json field compared as
text. They are faults of time, of the prelude, or of a wrong answer inside the
grammar; constructors are about what can be written, not about what it means.

## Not done

The other three targets still emit text. Their gates and operand checks stand;
the same move there is three more of this task.
