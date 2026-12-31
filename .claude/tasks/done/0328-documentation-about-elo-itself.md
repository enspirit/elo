# 0328 Documentation about Elo itself

## Problem

The CHANGELOG, and parts of the README and of the reference, say more about how
four target languages behave than about Elo, when a reader uses one of them.

## Idea

Elo is one language, described by its documentation, and each compiler does its
best to implement it. So the README, CHANGELOG, reference and stdlib speak of Elo only,
and what is specific to a target is on one page, by target.

## Done

- `web/src/pages/targets.astro`: running the code, what the host exchanges with
  it, known edge cases, and what 2.0 changes, for each target.
- The README delegates to the website; the CHANGELOG says what changes in Elo's
  terms, and summarises 1.2 and 1.3 (full text: the changelog of tag v1.3.0).
- The rule is in CLAUDE.md, and `website-menus.unit.test.ts` holds the menus of
  the new page.
