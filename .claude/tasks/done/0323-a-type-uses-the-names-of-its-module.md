# A type uses the names of its module

Found by the third review of 0322, and older than it. An imported type was
defined under the names its importer imports, so its condition called those:

    ./m   Positive = Int(i | abs(i) == i)
    ./n   {abs: fn(x ~> x)}
    main  import { Positive } from './m'
          import { abs } from './n'
          _ |> Positive

accepted -5: an unrelated import switched the check off. The other way round, a
condition that called a function its module imports, or named another type of
its module, did not compile where the type was imported.

`scopeProgram` defines the imported types outside every name of the header, and
an exported condition carries the names of its module that it mentions
(`carrying`, `src/modules.ts`).

Seen red: `reference/imports-scope.elo` did not compile on JavaScript, Ruby and
Python, and three of the five unit tests of `modules.unit.test.ts` failed, the
one above by accepting -5.
