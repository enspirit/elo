# A short stack on Ruby

Found by the third review of 0322. A Fiber of Ruby has less stack than
`maxRunDepth` functions may take, and the SystemStackError of the host came out,
which `rescue` does not even catch. `k_apply` raises an error of Elo, as
`kApply` does on Python since 0322.

Seen red on Ruby, in `test-runtime-limits.js`; Python only changed its words.
