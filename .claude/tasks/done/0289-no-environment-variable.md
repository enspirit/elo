# 0289 — ELO_MAX_STRING_LENGTH is gone

## Prompt

> Drop ELO_MAX_STRING.

## What was done

After 0288 the library no longer read `ELO_MAX_STRING_LENGTH`, and `eloc` and
`elo` read it as the starting value of `maxStringLength`: a second way to set
one limit. Nothing reads it now. `--limit maxStringLength=…` on a command
line, `limits: { maxStringLength }` in the API.

## Checks

`cli.integration.test.ts`: with the variable set to 50, `eloc --prelude-only
-t sql` writes the default limit and `elo` builds a string of 60 characters.
Red before the removal on both commands.
