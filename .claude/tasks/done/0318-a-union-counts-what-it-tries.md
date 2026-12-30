# 0318 A union counts what it tries

Found by the same attack round as 0317. `let T0 = Int|Bool, T1 = T0|T0, ...
T11 = T10|T10` is 200 characters and 4,096 alternatives, below
`maxTypeSize`. Each reads the value again, which nothing counted, and each
quoted the whole of a refused string in a message nobody sees.

- `pUnion` / `p_union` counts the value again for each alternative after the
  first (`kWalk`).
- `kQuote` / `k_quote` cuts a string at 100 characters in every message.

Red first, in `test-value-walk.js`: a list of 40,000 numbers on the three
targets, and a string of a million characters on Ruby and Python. A union a
person writes still reads the 40,000 numbers.
