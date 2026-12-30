# 0262 — JavaScript that cannot be written wrong

## Why

0261 made the SQL compiler unable to write SQL outside a closed set of forms.
"Safe by construction" was asked of the compiler, not of one target.

## What

* `src/compilers/code.ts`: what the targets' code files share. `Code<Target>`
  is the one type (`Sql` and `Js` are `Code<'sql'>` and `Code<'js'>`, and
  neither is the other), and `codeKit` issues to one file per target the only
  function that makes one. The closed-list check and the number writer are
  there too.

* `src/compilers/js-code.ts`: the type `Js` and the only functions that make
  one. Globals (`DateTime.fromISO`, `Math.min`, …), methods, properties and
  operators are closed lists; a helper is called by a name the prelude defines;
  an element is taken at a number; a key of the program is read by `kMember`.
  There is no computed member access, so the rule CLAUDE.md states about the
  emitted corpus is now a property of the compiler. The regular expression of
  `extract` is written in one place, closed against `/`, U+2028 and U+2029.
  The few statements an emission needs are fixed shapes (`letBlock`,
  `typedefBlock`, `guardBlock`, `assertion`, `failure`), and `program` is the
  one way out to text.
* `src/bindings/javascript.ts` and `src/compilers/javascript.ts` hold no
  JavaScript text. The shared string helpers of `stdlib.ts` (`simpleBinaryOp`,
  `helperCall`, `fnCall`, `identity`) are no longer used by this target.

## Proof that nothing else changed

Every expected output regenerated: all identical but five lines of
`lambda-invocation.expected.js`, where a lambda applied to no argument was
written `kApply(f, )` and is now `kApply(f)`.

## Tests

`code-contract.unit.test.ts` asks the same questions of every target in its
`TARGETS` list: no forged value, no kit issued twice, no code of one target
accepted by another, every constructor fed hostile text in every position, and
no cast, no template literal and one way out in the emitters. Adding a target
is adding a row. `sql-code.unit.test.ts` and `js-code.unit.test.ts` keep what is
particular to each. The JavaScript grammar gate stays as the independent check.

## Not done

Ruby and Python still emit text.
