# One rule for a function of the program

0273 wrote what a node is known to be twice: `noteKnown` in `transform.ts`
over the IR, and `noteKnown` in `typecheck.ts` over the AST, the same cases in
the same order, and the same refusal built in two places. CLAUDE.md told the
next person to add a node kind in both. The security bugs of this branch were
all a rule written twice, of which one copy was not kept.

`knownOf` in `src/known.ts` is the rule, over a node of either tree: the two
callers hand it how they recorded an operand and how they look a name up.
`refusalToCall` is the refusal; the transform throws it, the checker reports
it. No behaviour changes: the "(0273)" tests of `transform.unit.test.ts` and
the fixture `reference/function-of-the-program.elo` pass unchanged, and no
expected file moves.
