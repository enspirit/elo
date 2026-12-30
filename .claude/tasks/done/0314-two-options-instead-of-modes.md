# 0314 Two options instead of modes

Second step of the compile options of 2.0, on the strict typing of 0313.

## Decided

- `--input-type T` (`inputType`): the program is typed strictly, and the input
  is read once on entry by Elo's own schema, as `_ |> T`. No second mechanism.
- `--trust-input` (`trustInput`): the same without the reading.
- `--input-type Any`: strict typing, and the program reads its input itself.
- `--typecheck` is kept on `eloc`, short for `--input-type Any`.
- `--strict` and `--optimize` are gone; `--strip-guards` needs
  `--trust-input`; a refused program is not printed; an unknown option of `eloc`
  or `elo` is refused.
- On SQL there are no type definitions: the type types the reads of `$1`.

## How

`src/input.ts` writes `let _ = _ |> Input in <program>` as AST, so that the
checker, the transform and the emitters see what an author could have written.
`src/held.ts` follows what that reading proves: fields, elements of lists, and
names of them, by how a node is built. Off without a declared input: the
emission of every other program is what it was.

## Red first

`input-options.integration.test.ts`: 37 of its first 44 were red.

The matrix has two more modes per signature, `read` and `trusted`. It found:

- a Luxon value read as a record by a schema (JavaScript);
- the length of an interval cut in average months (Ruby);
- a `Duration` field that refused an interval (Ruby, Python);

and, found by reading what a schema lets through before trusting it, `|> Int`
of a whole number no float holds (the three targets). The first three are in
`reference/dynamic-arith-dispatch.elo`, red on JavaScript and Ruby, on Ruby, and
on Ruby and Python.

2,840 random programs that strict typing accepts answer the same with
`inputType`, with `trustInput` and with neither, on three inputs, where an
absent optional field is left out (a schema drops one given as null).

## Left

Schemas build a result per value read, which makes the reading on entry slower
than it needs to be. Next step.
