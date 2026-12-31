# 0329 Slow compiles the audit found

The audit of compile-time algorithms of 2026-12-31 found programs that every
default limit accepts and that held the compiler for seconds to minutes.

## Problem

Measured on main at ed84e89, Node 22:

| Program | Source | Before | After |
| --- | --- | --- | --- |
| 4,000 `merge` of a record of 3,300 fields, declared input type | 95 KB | 63 s | 2.0 s |
| 3,300 of them, each given to a function | 90 KB | 43 s | 1.9 s |
| a mistake on a long field name, in a function called with 3,500 types | 66 KB | 27 s | 0.4 s |
| 8,400 names bound again, 16,000 reads | 89 KB | 5.3 s | 0.2 s |
| a list inside 45 guards (parser alone) | 91 KB | 1.3 s | under 0.1 s |

## Causes

1. V8 hashes a string of more than 16,383 characters to its length. The table
   of types (`TypeInterner`) and the mistakes already said (`said`) were keyed
   on such strings, so each was compared with every other. 0312 fixed the same
   for `unique`, in the code that runs.
2. A name bound again opened a scope inside the one before (`typecheck.ts`), and
   `functions.ts` kept the names in a linked list, one link per binding: a read
   walked them all.
3. After the `in` of a guard the parser tries a range, and reads the body again
   when it is not one: once per guard around it.

## Fix

- `TextNumbers` (`src/lookup.ts`) numbers a text by pieces of 4,096 characters.
  Two texts have one number exactly when they are equal.
- `Scope.again` is the scope after a name is bound again, in the same table.
  What a function sees from where it was written is unchanged.
  `functions.ts` uses `Scope`.
- The parser keeps what a failed range read, and the body starts from it.
- `merge` and `patch` no longer look for a name written twice in a record that
  cannot have one, and numbering a type spends a step per part.

What remains is the size of the types: 4,000 records of 3,300 fields are 13
million fields. It is counted in steps (`maxWorkPerNode`).

## Not done

`eloc --lines` compiles the header of the file once per line. It is the
convention of our fixtures, and its output repeats the header as often.

## Red first

`compile-cost.unit.test.ts`: 7 red (45 s, 28 s, 21 s, 53 s and 10 s against a
budget of 5 s, and 24 guards 12 to 14 times one, in two shapes). These are
stages of the compiler that every target shares, so no fixture changes. The
parser was compared before and after on 83,000 programs, with locations: the same
AST or the same refusal. One of them caught a first version that accepted
`let a = 1 in if a then 1 else a |> f + 1`; it is in
`parser-termination.unit.test.ts`.
