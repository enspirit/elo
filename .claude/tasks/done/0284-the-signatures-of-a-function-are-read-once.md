# The signatures of a function are read once

CI failed on 0282, on one test with a clock: compiling a thousand chains of
97 nested `replace` took 10.1 s against a limit of 10. It took 5.4 s here
before 0282 and 5.6 s after: the test was at the edge, not broken by it.

A profile of the checker on that program: 2.2 s of 4.2 in
`parseSignatureKey`. `signaturesOf(name)` read the whole signature table and
parsed every key, at every call of the program. The table is read once, by
name, and read again when a signature is registered.

The checker on that program: 4.2 s to 0.9 s. The whole compile: 5.6 s to
3.3 s. No emitted line changes.
