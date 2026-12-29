# 0285 — The limits of the compiler are options

## Prompt

> The compiler has a certain number of constants that define limits. I'd like
> them to become compiler options, with very conservative defaults.

> Among those limits, we could have one about the size of the input source
> text. Introduce it once refactoring to options is done.

## What was there

Each bound was a constant beside the code that needed it: the depth three
times (`parser.ts`, `typecheck.ts`, `transform.ts`), the values of an AST in
the validator, the length of the output in `_emit.ts`, the modules, the depth
of imports and the size of an imported type in `modules.ts`, the reads per
node in `work.ts`. Three had an option (`maxDepth`, `maxValues`,
`maxImportDepth`) that the entry points above did not pass along; the others
had none. Nothing bounded the length of a source.

## What was done

* `src/limits.ts`: `Limits`, `DEFAULT_LIMITS` (frozen), `limitsOf` (the
  defaults with what the host changed; refuses a name that is not a limit and
  a value that is not a whole number of at least one), `raise` (how a refusal
  names its limit), `limitFromText` for a command line.
* Every entry point takes `limits?: Partial<Limits>`: `parse`,
  `parseTypeExpr`, `splitProgramHeader`, `loadProgram`, `scopeProgram`,
  `typecheck*`, `transform`, the four `compileTo...`, `compile`; `eloc` and
  `elo` take `--limit name=number`, more than once.
* `maxSourceLength`, new: refused in the constructor of the parser, before
  the lexer, so for a program, a module and a type given as text.
* Defaults: source 100,000 (new), depth 100, AST 1,000,000 → 100,000, output
  10,000,000 → 1,000,000, modules 200 → 50, import depth 32 → 16, type size
  10,000, reads per node 16.
* An imported type is measured where it is imported, with the limits of that
  compile, and no longer when its module is read: a module is not refused for
  a large type nobody imports.
* Tests that compile a very large program on purpose say so with `LARGE`
  (`test/support/large.ts`). With the lower defaults some of them were
  refused early and passed for the wrong reason (`hostile-shapes`: 162 cases
  never reached the stage they name); they were found by logging every
  refusal for size with the test that caused it.

## What stayed a constant, and why

They refuse no program, so they are not limits of what the compiler accepts:
`MAX_UNION_MEMBERS` and `MAX_UNION_COMBINATIONS` (a wider union is of unknown
type), `MAX_LISTED_FIELDS`, `MAX_DESCRIBED_NAMES`, `MAX_REPORTED_PER_CODE` and
`MAX_ERRORS` (how much a message lists), `MAX_INTERNED_CHARACTERS` (a cache),
`WORK_ALLOWANCE` (below it a program is not measured). `MAX_SIGNATURE_ARITY`
is about the standard library, not about a program. `ELO_MAX_STRING_LENGTH`
is a limit of the compiled code when it runs, read by the prelude.

## Checks

* `limits.unit.test.ts`, 29 tests: for each limit the default refuses, lowered
  refuses sooner, raised accepts, on the four targets where it applies. The
  four tests of `maxSourceLength` were red before the parser read it.
* `cli.integration.test.ts`: `--limit` on `eloc` and `elo`.
* The three levels, acceptance in three modes.
