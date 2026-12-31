# 0335 A Hash with text keys is refused on Ruby

## Problem

A record of Elo is a Hash whose keys are symbols. `JSON.parse` answers one whose
keys are texts unless told otherwise, and `o[:blocked]` of it is nil. So
`if _.blocked then 'deny' else 'allow'` answered `'allow'`, and nothing said that
the program had read nothing. A declared input with an optional field or `...`
let it through too.

## Decision

Refused, and not read. Reading both spellings would have to hold for `==`,
`merge`, `patch`, `unique` and the answer, where one record could hold a field
twice. Converting the input would read all of it at each call.

## Fix

- `k_field` reads a field. When it is absent, it asks whether it is there as a
  text, so a field that is there costs nothing more.
- `k_record` is asked by whatever takes a whole record (`k_type_of`,
  `k_deep_merge`, `k_patch`). It looks at the first key.
- `p_schema` refuses such a Hash rather than find a field missing.
- A `HashWithIndifferentAccess` reads by both, and is read as before.

## Known

A Hash that mixes both kinds of keys is refused where a field that is a text is
read, and by `==` or `merge` only when the text comes first.

## Checked

`test-ruby-host.js`: 15 new cases red, on Ruby only. JavaScript and Python have
one kind of key. The fixtures change by the helper that reads a field.
