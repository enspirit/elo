# 0311 Two regressions of the last fixes

The review attacked b35ce72 and compared it with 915f173.

## Problems

1. JavaScript: 0308 made the key `unique` files a long string under its
   length and its two ends of 32 characters. Strings that differ in the
   middle, as URLs do, shared one key and were compared pairwise until
   `maxValueSize` refused: 1,500 distinct URLs of 81 characters failed, where
   5,000 took 5 ms before. Ruby and Python answered 1500.
2. Python: 0309 reads a datetime with an offset in UTC, and `astimezone`
   raised the host's `OverflowError` when that instant leaves the years 1 to
   9999. Host data only; a program cannot write such a value.

## Fix

1. The key of a string of more than 64 characters is its length, its first
   32 characters and `kHash` of it: one pass over at most 4,096 characters,
   evenly spaced, so that a key costs no more for a string of a million. A
   program that crafts collisions still meets `maxValueSize`.
2. `kNum` answers the Elo failure "a date is of the years 1 to 9999".

## Red first

`test-host-values.js`: 1 red on JavaScript, 1 on Python.
