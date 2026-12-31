# 0338 The data given to `elo` does not name a file

## Problem

`elo -d @path` read the file, and ran it as a program when its name ended in
`.elo`. A script that hands to `-d` a text that comes from someone else let that
text choose any file of the machine.

## Fix

- `-d` is the data. A text that starts with `@` is an error that names
  `--data-file`, and never opens anything.
- `--data-file <path>` reads a file, as CSV when it ends in `.csv`.
- A `.elo` file is read as data only with `-f elo`.
- `--data-file` beside `-d` or `--stdin` is refused.

## What it breaks

`-d @file`, which was documented. Data that does start with `@` goes through
`--stdin`.

## Checked

`cli.integration.test.ts`: 4 cases red.
