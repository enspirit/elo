# 0302 The answer of a program is data of a bounded length

Found by the independent analysis of PR 41 at 2779731
(`/mnt/project-files/pr41-security-analysis/`).

## Problems

1. `kResult` (0298) counted the values of the answer and not the characters
   of its strings. One string of 1,000,000 characters held 10,000 times is
   10,000 values and 10 GB of JSON: a Node host with a heap limit of 64 MB
   reached 3.9 GB.
2. On JavaScript, a record of the answer with a field `toJSON` holding a
   function is read as one value by the host and written as another by
   `JSON.stringify`. The same holds for `then` (an awaited answer) and
   `toString`.

## Fix

`kResult` / `k_result` on the three targets:

* adds the length of each string and of each key, and refuses past the new
  limit `maxAnswerLength`, default 10,000,000 (a separate limit: charging
  characters to `maxValueSize` refused one string `maxStringLength` allows);
* refuses a function below the top of the answer. An answer that is itself
  a function is documented and stays.

The refusal is made on Ruby and Python too, so that a program answers
the same on the three.

## Red first

`test/acceptance/test-value-walk.js`: 7 red on JavaScript and 7 on Ruby
(the run was cut before Python). Unit: four cases in `limits.unit.test.ts`.

## Changes behaviour

A program that answers a record or a list holding a function is refused when it runs.

## Not done

A field named `__proto__` in the answer is an own data property, as
`JSON.parse` makes one, and `Object.assign({}, answer)` reads it as a
prototype. Elo holds that a key named `__proto__` is data (four tests say
so), so the answer is not refused: the running-safely guide says to treat
the answer as parsed JSON.

## Added after the analysis re-ran its attacks

On Ruby and Python a whole number of more than 1,024 bits inside the answer
is refused, and the digits of the others are counted with the characters:
`let s = 3 ^ 600000, a = [s, s, ...] in a` answered in 0.02 s and the host's
`to_json` took 6 s for ten references. An answer that is one whole number,
built by Elo, is not walked and is at most `maxStringLength` bits.
