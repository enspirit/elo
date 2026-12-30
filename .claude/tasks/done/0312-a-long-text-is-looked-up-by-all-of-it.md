# 0312 A long text is looked up by all of it

Bernard, about the hash `unique` files a long string under on JavaScript:
"There's no standard Javascript way of having that unique made sound??"

## Problem

`kHash` read at most 4,096 characters, evenly spaced. Strings of 8,192
characters or more that differ only in the others shared one key and were
compared pairwise: 1,500 strings of 50,000 characters that differ by six
digits in the middle were refused (`maxValueSize`). The answer was never
wrong, as `kEq` decides. Ruby and Python were not affected.

## What JavaScript has

`Map` and `Set` compare strings exactly, so they are sound. But V8 hashes a
string of more than 16,383 characters to its length, so a Map of long strings
of one length compares each with every other. Measured on Node 22, a `Set`
of 5,200 strings of 100,000 characters: 95 s. By pieces of 4,096: 0.9 s.

## Fix

`kIntern` gives a text of more than 64 characters a number, from a `Map` that
lives as long as one `unique`. A longer text than 4,096 characters is the
numbers of its pieces, again and again until one piece is left. No hash of
ours remains, and two texts have one number only when they are equal.

A piece counts in `maxValueSize`. The cost: a text is read each time it stands
in the list. One string of a million characters 1,400 times takes 2 s where
it took 10 ms, and 100,000 times is refused.

## Red first

`test-host-values.js`: 2 red on JavaScript, none on Ruby and Python.
