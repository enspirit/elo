# An empty list is a list of any type

Strict typing refused `inventory.duplicates` and `vat.number` of ofi.dev, which
are right. Both hold a `[]`: the seed `{seen: []}` of a `reduce`, and a
fallback row with `shapes: []`. `[]` was typed as a list of unknown elements,
and one unknown among several types makes the whole unknown.

## The rule

The element of `[]` is of the type of no value (`NEVER` in `types.ts`), which
`fail` answers already. It is a union of no member: whatever is asked of each
member holds, and joined with another type it is the other. Beside another
list, `[]` is that list. `sum([])` is an Int, since it is 0, and `first([])` is
null. The elements of `xs + ys` are those of both: `acc + [x]` is what follows a
`[]`, and the signature says only that it is a list.

It is in strict typing only, and gives no type a value is trusted for: the
compiled code checks an operand it did not build, as before.

## Seen red

24 tests of `strict-typing`. What it accepts is run too, with the types
found and without, on lists that are empty and lists that are not.
