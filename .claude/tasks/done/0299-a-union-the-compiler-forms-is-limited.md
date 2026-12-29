# 0299 A union the compiler forms is limited

## Problem

`maxUnionMembers` (0293) counts the types one written union names. The unions
the checker and the transform form were kept up to a constant of 256 members
written beside `join`, and then counted as unknown: the branches of a chain
of `if`, the elements of a list, the operands of `|`, and written unions
flattened one into another through their names (8 names of 8 members).
Every use of a union looks at each member.

## Fix

A limit `maxInferredUnionMembers`, default 32. `join` (`src/types.ts`)
refuses a union of more distinct members, naming the limit. The limit of the
compile in progress is said by its entry points (`unionsOf`, called by
`transform` and by the type checker), because `inferType` joins from places
that have no compile in hand.

## Measured

At 32 members, the worst found: a program of 91,000 characters holding 49
unions of 32 records and 1,622 calls that make two of them meet checks in
0.15 s and compiles in 0.2 s; it runs in 3 ms. Ten smaller shapes (a field
read, `==`, `merge`, `deepMerge` 200 times, a record of unions read 500
times) compile in under 45 ms each.

Test programs (2,042 lines): none refused at 32; 3 refused at 16, 4 and 8;
8 at 2.

## Red first

`limits.unit.test.ts`: 25 red before, over three shapes on the checker and
three compilers, the default, lowered and raised.

## Changes behaviour

A value that is one of more than 32 types was unknown past 256 and is now
refused past 32. Two tests that write a union of 100 through a raised
`maxUnionMembers` raise this one too.
