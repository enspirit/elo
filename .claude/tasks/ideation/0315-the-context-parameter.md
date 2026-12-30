# 0315 The context parameter, `$`

A plan, not a next step. It replaces `0261` of the branch
`feat/context-parameter`, written before a program had one timezone (0314).

## Why

`--timezone` fixes the timezone when compiling. One program compiled once and
run for users of several timezones cannot use it, and the default, the timezone
of the host, is not theirs. The timezone has to be given with each call.

## What

A program is `f(input, context)`, and `$` is the context.

- `$.timezone`: a String, the timezone of this call. Absent, it is the one of
  `--timezone`, and else the one of the host. The option becomes the default.
- `$.request`: a `Data`, whatever the host puts there. It is coerced as any
  input is.
- Nothing else at first. The keys are a closed list, so `$.timezon` is refused
  when compiling.
- `$` is not bound again, as `_` is not.

Later, each with its own decision: `$.now`, which makes `NOW` a value a test can
choose, and `$.locale`, when something is formatted.

## The point to decide

A program that says `NOW` or `Datetime(_.x)` and never `$` must still follow the
timezone of the call, or `$.timezone` would be of no use to programs already
written. So the second parameter is emitted when the program reads a timezone,
and not only when it says `$`. Two ways:

1. The compile option `context: true` asks for the second parameter. Without
   it the emission is the one of today. **Recommended**: a host that does not
   want it sees nothing, which matters most on SQL.
2. Always, for a program that reads a timezone. No option, but on SQL nearly
   every program with dates then needs `$2` bound.

## How

0314 did the part that touched every emitter: the timezone is the last operand
of each helper that needs it. The emitters write `"local"` or a name there
(`ctx.timezone`), and would write a read of the context instead.

| target | parameter | the timezone |
| --- | --- | --- |
| JavaScript | `(function(_, $) { … })` | `kContext($, "Europe/Brussels")` |
| Ruby | `->(_, _ctx = nil) { … }`, since `$x` is a global | `k_context(_ctx, …)` |
| Python | `(lambda _, _ctx=None: …)` | `kContext(_ctx, …)` |
| SQL | `$2`, a `jsonb`, only when it is read | `elo_context($2, …)` |

- The helper answers the default when the host gave nothing, and refuses a name
  that is no timezone. It is run-time data: `timezoneOf` checks only the option.
- A name in the context is never written in the code.
- `compileToSQLWithMeta` says `usesContext` beside `usesInput`.
- SQL: an index on an expression needs a constant timezone, so a query that must
  use one keeps `--timezone`.

## In order

1. The runners: a way to give a context to the four acceptance runners, and
   `elo --context '{"timezone": "Europe/Brussels"}'`. No assertion can be
   written before.
2. `test-timezone.js` with the timezone given at the call instead of the
   compile: the same answers are expected. Seen red.
3. The parser: `$`, and the refusal to bind it.
4. The type of `$`, and strict typing of its fields.
5. The helper and the second parameter, target by target.
6. README, Learn and Reference.

## Done when

- The fixtures regenerated without the option show no difference.
- One compiled program answers as the one compiled for each timezone does.
