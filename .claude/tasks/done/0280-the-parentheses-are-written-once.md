# The parentheses are written once

Since 0269 a constructor gives its result a level and reads its operands at
the level it needs: the parentheses of an operand are the constructor's to
write. The logic that wrote them before was still there, beside it: a
precedence table and a `needsParens` per compiler, `emitWithParens` in the
context, `isNativeBinaryOp` and an operator map per binding, and a
`needsParens` argument to `sign`. Two answers to one question, of which one
was never asked alone.

Removed, with `binaryOp` and `unaryOp` of `stdlib.ts`, which no emitter used.
About 330 lines of `src/` less.

## What says it is the same

`test-grouping.sh`: every operator inside every operator, on each side, on the
four targets, against its fully parenthesised form. It passes unchanged:
js 5,320 trees, ruby 3,840, python 5,016, sql 11,648.

The expected files lose parentheses the old logic wrote and no target needed,
`(kEq(a, b)) == True` on Python and `NOT (a < b)` on SQL: 23 lines in 14
files. No line gains any.
