# A program nests no deeper than a person writes it

## The ask

> we should apply a small limit to everything that looks like nested or union.
> No more that N nested let, no more than M nested objects, no more than O
> nested imports, no more than P union types, etc. All should be compiler
> options. I think this is a major guardrail in practice, that will only
> occasionally reject valid programs. The earliest we can put those limits
> (parsing), the best.

## What the corpus holds

2,044 programs of the fixtures, examples and website: `let` inside `let` 5 at
most, records and lists inside one another 3, functions 2, calls 5, guards 2, types 3, names in
one `let` 3, and no union wider than 3.

## The limits

| limit | default | counts |
|---|---|---|
| `maxLetDepth` | 8 | `let` on the way from the root to a node |
| `maxLiteralDepth` | 8 | records and lists, together |
| `maxLambdaDepth` | 4 | functions |
| `maxCallDepth` | 8 | calls and applications: a call in an operand of a call |
| `maxGuardDepth` | 8 | guards and checks |
| `maxTypeDepth` | 8 | record types, list types and constraints, together |
| `maxUnionMembers` | 8 | the types one union names |
| `maxImportDepth` | 8, was 16 | modules on a chain of imports |

`src/nesting.ts` is one walk with its own stack. It is called on what `parse`,
`parseTypeExpr` and `splitProgramHeader` answer, and wherever `assertAst` is:
the transform, the checker (the expression and the type of the input) and
`scopeProgram`, since an AST given to the API never met the parser.

Calls and guards were added on the finding of the thread that measured the
limits against past reports: `patch` in `patch`, `replace` in `replace` and
thirty guards are what three of them were.

Not counted: an operator in an operand of an operator, the names of one `let`, the elements of one list, `if` in `if`
(a chain of `else if` is one inside the other), and the unions the checker
infers from the branches of an `if`, which no parser sees.

## Red first

`limits.unit.test.ts`, "nesting and unions": with the walk made to answer at
once, 11 of 12 red (the twelfth was the test's own mistake). Each shape: the
default accepts at the limit and refuses past it by name, lowered refuses
sooner, raised accepts on three targets, and an AST parsed with a raised limit
is refused by the compilers and the checker with the default.

## What it rejected

No fixture, example or page. 19 tests that nest on purpose (22 `let`, 24
records, a union of 20,000) now say so with `LARGE` or the limit they are
about.
