# 0263 — Ruby that cannot be written wrong

## Why

The third target of 0261 and 0262. Ruby is where a string literal was a way in:
a double-quoted string interpolates `#{…}`, `#@x`, `#@@x` and `#$x`, and three
emitters had each to remember it.

## What

* `src/compilers/ruby-code.ts`, on the kit of `code.ts`. `rubyString` is the
  one writer of string literals. Methods (`upcase`, `fdiv`, `beginning_of_day`,
  …) and constants (`Date.today`, `Date.parse`, …) are closed lists: `send`,
  `eval`, `instance_eval`, `system`, `constantize` and `File.read` have no
  spelling. A helper is called by a name the prelude defines. The statements an
  emission needs are fixed shapes (`letBlock`, `typedefBlock`, `guardBlock`,
  `firstPresent`, `memberRead`, `elementOfList`, `assertion`, `failure`), and
  the kind of a guard is one of two words there, which is where the guard-type
  injection of the AST API would now stop a second time.
* `src/bindings/ruby.ts` and `src/compilers/ruby.ts` hold no Ruby text.

## Proof that nothing else changed

Every expected output regenerated: all identical but five lines of
`lambda-invocation.expected.ruby` (`k_apply(f, )` is now `k_apply(f)`). Ruby
acceptance is green plain, optimized and forced-dynamic.

## Tests

A row in `code-contract.unit.test.ts`, whose reading of an emission treats a
double-quoted string that interpolates as code; `ruby-code.unit.test.ts` for
what is particular to Ruby. The Ripper gate stays as the independent check.
