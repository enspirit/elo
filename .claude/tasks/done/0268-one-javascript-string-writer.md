# 0268 — One JavaScript string writer

## Why

Code scanning on the pull request flagged `guardBlock` in `js-code.ts`:
`JSON.stringify` is not a sanitizer for code. It is right about one thing.
`JSON.stringify` writes a valid JavaScript string, but leaves `</script>` and
U+2028 as they are. Elo runs its output with `new Function`, where that is
harmless; a host that inlines compiled JavaScript in a page would have its
script element closed by a guard label or a text of the program.

And the JavaScript file had four places that called `JSON.stringify`, where
Ruby and Python have one writer.

## What

`jsString` in `js-code.ts`: JSON's escapes, then `<`, `>`, U+2028 and U+2029
as `\uXXXX`. `str`, `pathArray`, `guardBlock` and, through `str`,
`matchFields` use it. The value of every string is unchanged.

Red first: one assertion over four constructors (`js-code.unit.test.ts`).

Two expected JavaScript files change, where a text of the program holds `<`.

## The two other alerts

`test/unit/compilers/ruby.unit.test.ts:122` and
`test/unit/website-examples.unit.test.ts:50` are regular expressions of tests,
on lines this branch did not change (both date from the first commit of the
history). The scanner says itself that alerts not introduced by a large pull
request may be reported on it. Left as they are.
