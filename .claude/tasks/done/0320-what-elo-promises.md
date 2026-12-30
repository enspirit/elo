# 0320 What Elo promises, and what it does not

Elo is a small expression language, for the expressions people write. It is not
designed for very strange, long or subtle programs with strict guarantees on
edge cases. Nothing said so, and the home page said "semantically equivalent".

* README: a section says what is promised (the same answer on four targets on
  the programs people write), what holds for every program (it only computes),
  and what is not promised (edge cases).
* Home page: the same in two sentences.
* Security page: what a program can *reach* holds for every program; what it
  *answers* on an edge case is a bug at most, and out of the scope of a report.
* Reference page: "Known Differences", the list we live with.
