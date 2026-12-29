# A let nested too deep is refused where it is read

## The problem

"Known and not fixed": the parser rereads nested `let` bodies, a constant
factor of about 50.

`in` after a value ends a binding or starts a range test, and the parser tries
the range first. With `let a = 1 in (…)` at every level, a level reads its
whole body to find no range and then reads it for real. The memo of failed
starts (1.2.x) keeps that from doubling, so the body is read once per `let`
around it: the depth times the size, up to `maxDepth`.

## The fix

The factor is the depth of `let`, which 0293 limits to 8. That limit was
applied to the tree, after the whole source was read. The parser now counts
`let` as it reads them and refuses the one too deep before reading under it.
The two counts are the same number and the same message.

Measured on a body of 60,000 characters: 0.13 µs per character plain, 1.0
under 8 `let` (the most allowed), and forty `let` took 437 ms to be refused.

## Red first

`parser-termination.unit.test.ts`, "a let nested too deep is refused where it
is read": 437 ms against a budget of 100 before; the second test holds the
cost under the deepest `let` allowed to a few plain reads.

## Not done

The speculation itself. Telling a range from the end of a binding without
reading ahead needs the grammar to say which one `in` is, and that is a
change of the language.
