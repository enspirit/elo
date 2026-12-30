# 0317 The bounds of an interval of dates

Found by an attack round before the bounty reopens: random programs built from
the signatures of `typedefs.ts`, compiled with `--input-type`, run on
hostile inputs on JavaScript, Ruby and Python and compared.

`start` and `end` are declared to answer a Datetime. On Ruby the Range of two
dates holds two `Date`s, and `first` handed one over: `hour(start(i))` raised a
`NoMethodError`, and `endOfWeek(end(i))` answered a midnight where the others
answer the last instant of the day. Both now go through `k_at`.

Red first: 5 of the 9 assertions, on Ruby only.

After it, 144,000 runs of 14,400 programs raise no error of a host.
