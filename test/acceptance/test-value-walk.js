#!/usr/bin/env node
/*
 * Acceptance: one call costs what the value is, as it was built.
 *
 * `let a1 = [a0, a0], a2 = [a1, a1], …` builds in thirty steps a value that
 * is a billion values when it is walked as the tree it stands for, and `==`,
 * `String` and `deepMerge` walk it so. `unique` compared every element with
 * every one before it. Each took minutes in one call of a short program. A
 * walk is counted and refused past it (the limit
 * `maxValueSize`), the check of a value against a type too, and `unique`
 * looks a scalar up instead of comparing it. Run on JavaScript, Ruby and
 * Python under a time budget; SQL holds a value as the tree it is. The answer
 * of a program is walked the same way before the host has it, because a host
 * writes it out.
 */
'use strict';

const { spawnSync, execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.join(__dirname, '..', '..');
const eloc = path.join(root, 'bin/eloc');
const BUDGET_MS = 5000;
// A type as deep as the values built here is deeper than a person writes one.
const limited = (limit) => ['--limit', 'maxTypeDepth=40', ...(limit ? ['--limit', limit] : [])];
const compile = (target, source, limit) => execFileSync('node', [eloc, '-t', target, ...limited(limit), '-e', source], { encoding: 'utf8' }).trim();
const pythonPrelude = (limit) => execFileSync('node', [eloc, '--prelude-only', '-t', 'python', ...limited(limit)], { encoding: 'utf8' });

// The input `_`: 40,000 numbers of which 20,000 are distinct, then as many lists.
const RUN = {
  js: (code, limit) => ['node', ['-e',
    `const n = Array.from({ length: 40000 }, (_, i) => i % 20000); const input = { n, l: n.slice(0, 6000).map(i => [i % 3000]) };
     const size = (v) => (typeof v === 'object' && v !== null ? 'size ' + JSON.stringify(v).length : v);
     try { console.log(size((${code})(input))) } catch (e) { console.log('refused: ' + e.message) }`]],
  ruby: (code, limit) => ['ruby', ['-ractive_support/all', '-e',
    `n = (0...40000).map { |i| i % 20000 }; input = { n: n, l: n.first(6000).map { |i| [i % 3000] } }
     size = ->(v) { v.is_a?(Array) || v.is_a?(Hash) ? "size #{v.to_json.length}" : v }
     begin; puts(size.call((${code}).call(input))); rescue => e; puts 'refused: ' + e.message; end`]],
  python: (code, limit) => ['python3', ['-c',
    `${pythonPrelude(limit)}\nn = [i % 20000 for i in range(40000)]\ninput = {'n': n, 'l': [[i % 3000] for i in n[:6000]]}\nimport json\nsize = lambda v: 'size %d' % len(json.dumps(v)) if isinstance(v, (list, dict)) else v\ntry: print(size((${code})(input)))\nexcept Exception as e: print('refused: ' + str(e))`]],
};

const shared = (name, levels, leaf, pair) => {
  let source = `${name}0 = ${leaf}`;
  for (let i = 1; i <= levels; i++) source += `, ${name}${i} = ${pair(`${name}${i - 1}`)}`;
  return source;
};
const list = (name, levels) => shared(name, levels, '[1]', x => `[${x}, ${x}]`);
const record = (name, levels) => shared(name, levels, '{a: 1}', x => `{a: ${x}, b: ${x}}`);
// A value inside a value, `levels` times: each name holds the one before it.
const deep = (name, levels) => shared(name, levels, '[1]', x => `[${x}]`);
const deepRecord = (name, levels) => shared(name, levels, '{a: 1}', x => `{a: ${x}}`);
const TOO_DEEP = /refused: .*maxValueDepth/;
const nested = (levels) => '['.repeat(levels + 1) + 'Int' + ']'.repeat(levels + 1);
const REFUSED = /refused: .*maxValueSize/;

const CASES = [
  ['String of a small shared value', `let ${list('a', 3)} in String(a3)`, /^\[\[\[\[1\], \[1\]\], \[\[1\], \[1\]\]\], \[\[\[1\], \[1\]\], \[\[1\], \[1\]\]\]\]$/m],
  ['== of two small shared values', `let ${record('a', 8)}, ${record('b', 8)} in a8 == b8`, /^(true|True)$/m],
  ['deepMerge of two small shared values', `let ${record('a', 8)}, ${record('b', 8)} in deepMerge(a8, b8) == a8`, /^(true|True)$/m],
  ['String of a value shared thirty times', `let ${list('a', 30)} in length(String(a30))`, /refused: .*(maxValueSize|maxStringLength)/],
  ['== of two lists shared thirty times', `let ${list('a', 30)}, ${list('b', 30)} in a30 == b30`, REFUSED],
  ['== of two records shared thirty times', `let ${record('a', 30)}, ${record('b', 30)} in a30 == b30`, REFUSED],
  ['!= of two records shared thirty times', `let ${record('a', 30)}, ${record('b', 30)} in a30 != b30`, REFUSED],
  ['deepMerge of two records shared thirty times', `let ${record('a', 30)}, ${record('b', 30)} in isNull(deepMerge(a30, b30))`, REFUSED],
  ['a shared value looked for in a list', `let ${list('a', 30)}, ${list('b', 30)} in contains([b30], a30)`, REFUSED],
  ['a small shared value against its type', `let T = ${nested(3)} in let ${list('a', 3)} in length(a3 |> T)`, /^2$/m],
  ['a value shared thirty times against its type', `let T = ${nested(30)} in let ${list('a', 30)} in length(a30 |> T)`, REFUSED],
  ['a record shared thirty times against an open type', `let T = {a: Any, ...: Any} in let ${record('a', 30)} in isNull(a30 |> T)`, /^(false|False)$/m],
  ['unique of 40,000 numbers', `length(unique(_.n))`, /^20000$/m],
  ['unique keeps what == tells apart', `length(unique([1, 1.0, 2.5, 'a', '1', true, [1], [1], {a: 1}, {a: 1}, null, null, 2.5, 'a', false]))`, /^9$/m],
  ['unique of 6,000 lists is answered or refused', `length(unique(_.l))`, /^3000$|refused: .*maxValueSize/m],
  // What a program answers is written out by its host, as the tree it stands for.
  ['a small shared value as the answer', `let ${list('a', 3)} in a3`, /^size \d+$/m],
  ['the input as the answer', `_.n`, /^size \d+$/m],
  ['a list shared thirty times as the answer', `let ${list('a', 30)} in a30`, REFUSED],
  ['a record shared thirty times as the answer', `let ${record('a', 30)} in a30`, REFUSED],
  ['a shared value as one branch of the answer', `let ${list('a', 30)} in if length(_.n) > 0 then {x: a30} else []`, REFUSED],
  ['a shared value answered by a function', `let ${list('a', 30)}, f = fn(x ~> [x, a30]) in f(1)`, REFUSED],
  ['a shared value inside a map as the answer', `let ${list('a', 30)} in map([1], fn(x ~> a30))`, REFUSED],
  ['an answer under a lowered limit', `[[1, 2], [3, 4], [5, 6]]`, /refused: Value size limit \(5\).*maxValueSize/, 'maxValueSize=5'],
  ['the same answer under the default', `[[1, 2], [3, 4], [5, 6]]`, /^size \d+$/m],
  // The answer is counted as it is written: the characters of its strings
  // and of its keys too, since a long string held a thousand times is a
  // thousand long strings of JSON.
  ['a long string held 100 times as the answer', `let s = 'a' * 1000000, a = [s, s, s, s, s, s, s, s, s, s], b = [a, a, a, a, a, a, a, a, a, a] in b`, /refused: .*maxAnswerLength/],
  ['a long string as the answer', `['a' * 1000000]`, /^size \d+$/m],
  ['strings under a lowered length', `['abc', 'def']`, /refused: Answer length limit \(5\).*maxAnswerLength/, 'maxAnswerLength=5'],
  ['keys under a lowered length', `{abcdef: 1}`, /refused: Answer length limit \(5\).*maxAnswerLength/, 'maxAnswerLength=5'],
  ['the same under the default', `[['abc', 'def'], {abcdef: 1}]`, /^size \d+$/m],
  // A host has protocols of its own for a value that holds a function
  // (toJSON, then, toString).
  ['a function in a record of the answer', `{amount: 10, toJSON: fn(k ~> {amount: 999})}`, /refused: .*holds a function/],
  ['a function in a list of the answer', `[1, [fn(x ~> x)]]`, /refused: .*holds a function/],
  ['a function answered by a function', `let f = fn(x ~> {next: fn(a, b ~> x)}) in f(1)`, /refused: .*holds a function/],
  // A whole number has no end on Ruby and Python, and each square doubles it.
  ['a whole number squared six times', `let a = 3 ^ 600000, b = a * a, c = b * b, d = c * c, e = d * d, f = e * e, g = f * f in g > 1`, /refused: .*whole number/, undefined, ['ruby', 'python']],
  ['a whole number squared in a reduce', `reduce([1, 2, 3, 4, 5, 6, 7, 8], 3 ^ 600000, fn( acc, x ~> acc * acc )) > 1`, /refused: .*whole number/, undefined, ['ruby', 'python']],
  // A whole number is one a float holds, on Ruby and Python: past it Python
  // raised its own OverflowError in mixed arithmetic.
  ['10 ^ 400 plus a float', `(10 ^ 400) + 0.5 > 1`, /refused: .*whole number/, undefined, ['ruby', 'python']],
  ['10 ^ 400 minus a float', `(10 ^ 400) - 0.5 > 1`, /refused: .*whole number/, undefined, ['ruby', 'python']],
  ['10 ^ 400 modulo a float', `(10 ^ 400) % 7.5 > 1`, /refused: .*whole number/, undefined, ['ruby', 'python']],
  ['10 ^ 400 to a fractional power', `(10 ^ 400) ^ 0.5 > 1`, /refused: .*whole number/, undefined, ['ruby', 'python']],
  ['10 ^ 400 divided', `(10 ^ 400) / 3 > 1`, /refused: .*whole number/, undefined, ['ruby', 'python']],
  ['sqrt of 10 ^ 400', `sqrt(10 ^ 400) > 1`, /refused: .*whole number/, undefined, ['ruby', 'python']],
  ['Float of 10 ^ 400', `Float(10 ^ 400) > 1`, /refused: .*whole number/, undefined, ['ruby', 'python']],
  ['sum with 10 ^ 400', `sum([10 ^ 400, 1.5]) > 1`, /refused: .*whole number/, undefined, ['ruby', 'python']],
  ['a product past a float', `let a = 2 ^ 600 in a * a > 1`, /refused: .*whole number/, undefined, ['ruby', 'python']],
  ['a product past a float, of unknown type', `let f = fn( a, b ~> a * b ), a = 2 ^ 600 in f(a, a) > 1`, /refused: .*whole number/, undefined, ['ruby', 'python']],
  ['a sum past a float', `let a = 2 ^ 1023 in (a + a) + 0.5 > 1`, /refused: .*whole number/, undefined, ['ruby', 'python']],
  ['a sum past a float, of unknown type', `let f = fn( a, b ~> a + b ), a = 2 ^ 1023 in f(a, a) + 0.5 > 1`, /refused: .*whole number/, undefined, ['ruby', 'python']],
  ['a difference past a float', `let a = 2 ^ 1023 in ((0 - a) - a) + 0.5 < 1`, /refused: .*whole number/, undefined, ['ruby', 'python']],
  ['a sum past a float in a reduce', `reduce([1, 2, 3, 4, 5, 6, 7, 8], 2 ^ 1020, fn( acc, x ~> acc + acc )) + 0.5 > 1`, /refused: .*whole number/, undefined, ['ruby', 'python']],
  ['a text of 400 digits read as a whole number', `Int('1' + '0' * 400) > 1`, /refused: .*whole number/, undefined, ['ruby', 'python']],
  ['a whole number a float holds, and its sum with a float', `let a = 2 ^ 1023 in a + 0.5 > 1`, /^(true|True)$/m, undefined, ['ruby', 'python']],
  ['a text of 300 digits read as a whole number', `Int('1' + '0' * 300) > 1`, /^(true|True)$/m, undefined, ['ruby', 'python']],
  // A host writes a whole number digit by digit, and JSON has no number a
  // float cannot hold.
  ['a large whole number held twice in the answer', `let s = 3 ^ 600000, a = [s, s] in a`, /refused: .*whole number/, undefined, ['ruby', 'python']],
  ['a whole number a float holds in the answer', `[3 ^ 600, {a: 2 ^ 1000}]`, /^size \d+$/m, undefined, ['ruby', 'python']],
  // How deep a value goes is the program's choice too, and a walk that calls
  // itself per level ended in the host's own stack error.
  ['== of two values 50 deep', `let ${deep('a', 50)}, ${deep('b', 50)} in a50 == b50`, /^(true|True)$/m],
  ['== of two values 1,200 deep', `let ${deep('a', 1200)}, ${deep('b', 1200)} in a1200 == b1200`, TOO_DEEP],
  ['String of a value 1,200 deep', `let ${deep('a', 1200)} in length(String(a1200))`, TOO_DEEP],
  ['deepMerge of two records 1,200 deep', `let ${deepRecord('a', 1200)}, ${deepRecord('b', 1200)} in isNull(deepMerge(a1200, b1200))`, TOO_DEEP],
  ['a value 1,200 deep looked for in a list', `let ${deep('a', 1200)}, ${deep('b', 1200)} in contains([a1200], b1200)`, TOO_DEEP],
  ['unique of values 1,200 deep', `let ${deep('a', 1200)}, ${deep('b', 1200)} in length(unique([a1200, b1200]))`, TOO_DEEP],
  ['a value 1,200 deep as the answer', `let ${deep('a', 1200)} in a1200`, TOO_DEEP],
  ['a value 50 deep as the answer', `let ${deep('a', 50)} in a50`, /^size \d+$/m],
  ['== under a lowered depth', `[[[[1]]]] == [[[[1]]]]`, /refused: Value depth limit \(3\).*maxValueDepth/, 'maxValueDepth=3'],
  ['an answer under a lowered depth', `[[[[1]]]]`, /refused: Value depth limit \(3\).*maxValueDepth/, 'maxValueDepth=3'],
  ['== of the same under the default', `[[[[1]]]] == [[[[1]]]]`, /^(true|True)$/m],
  // The limit is the compile's: lowered it refuses sooner, and a higher one accepts.
  // A union tries each of its alternatives on the value it is given: a named
  // type is short, and thousands of alternatives once it is written out.
  ['a list against a union of thousands', `let ${shared('T', 11, 'Bool|Date', x => `${x}|${x}`)}, L = [T11|Int] in length(_.n |> L)`, REFUSED],
  ['a long string against a union of thousands', `let ${shared('T', 11, 'Int|Bool', x => `${x}|${x}`)} in isNull(padEnd('', 1000000, 'x') |> T11)`, /refused: .*no union alternative matched/],
  ['a list against a union a person writes', `let L = [Null|String|Int] in length(_.n |> L)`, /^40000$/m],
  ['== under a lowered limit', `[[1, 2], [3, 4], [5, 6]] == [[1, 2], [3, 4], [5, 6]]`, /refused: Value size limit \(5\).*maxValueSize/, 'maxValueSize=5'],
  ['String under a lowered limit', `String([[1, 2], [3, 4], [5, 6]])`, /refused: Value size limit \(5\).*maxValueSize/, 'maxValueSize=5'],
  ['a type under a lowered limit', `let T = [[Int]] in length([[1, 2], [3, 4], [5, 6]] |> T)`, /refused: Value size limit \(5\).*maxValueSize/, 'maxValueSize=5'],
  ['== of a shared value under a lowered limit', `let ${list('a', 5)}, ${list('b', 5)} in a5 == b5`, /refused: Value size limit \(50\).*maxValueSize/, 'maxValueSize=50'],
  ['== of the same under a higher one', `let ${list('a', 5)}, ${list('b', 5)} in a5 == b5`, /^(true|True)$/m, 'maxValueSize=200'],
];

let failures = 0;
for (const [target, command] of Object.entries(RUN)) {
  for (const [name, source, wanted, limit, targets] of CASES) {
    if (targets && !targets.includes(target)) continue;
    // ELO_ONLY=<words of a name> runs the cases whose name has them, while working on one.
    if (process.env.ELO_ONLY && !name.includes(process.env.ELO_ONLY)) continue;
    const [cmd, args] = command(compile(target, source, limit), limit);
    const started = Date.now();
    const run = spawnSync(cmd, args, { encoding: 'utf8', timeout: BUDGET_MS, maxBuffer: 64 * 1024 * 1024 });
    if (run.error && run.error.code === 'ENOENT') {
      console.error(`${cmd} is not on PATH; this acceptance check needs it`);
      process.exit(1);
    }
    const ok = run.signal === null && wanted.test(run.stdout + run.stderr);
    console.log(`  ${ok ? '✓' : '✗'} ${target}: ${name} (${Date.now() - started} ms)`);
    if (!ok) {
      failures++;
      console.log(`    ${run.signal ? `killed after ${BUDGET_MS} ms` : (run.stdout + run.stderr).replace(/\s+/g, ' ').slice(-200)}`);
    }
  }
}
console.log(failures === 0 ? 'Value walk: all checks passed' : `Value walk: ${failures} failed`);
process.exit(failures === 0 ? 0 : 1);
