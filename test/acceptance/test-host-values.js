#!/usr/bin/env node
/*
 * Acceptance: a value the host hands in is a value of Elo or an Elo failure.
 *
 * Found by the last review of the branch, each with a host error or a refusal
 * of a value the host gives every day:
 *
 * - Python: a whole number no float holds, read as a Float (`Float(_.h)`, a
 *   field declared Float), raised the host's OverflowError.
 * - Python: a `datetime.date`, which is what a driver gives for a date column,
 *   was of no kind Elo knows. It is the Date it says.
 * - JavaScript: `unique` wrote every string of a value into the key it files
 *   the value under, so a value holding one long string many times asked for a
 *   string the engine cannot make (RangeError).
 */
'use strict';

const { spawnSync, execFileSync } = require('node:child_process');
const path = require('node:path');

const eloc = path.join(__dirname, '..', '..', 'bin/eloc');
const compile = (target, source) => execFileSync('node', [eloc, '-t', target, '-e', source], { encoding: 'utf8' }).trim();
const pythonPrelude = execFileSync('node', [eloc, '--prelude-only', '-t', 'python'], { encoding: 'utf8' });

const RUN = {
  js: (code, input) => ['node', ['-e', `try { console.log((${code})(${input})) } catch (e) { console.log((e.name === 'EloFailure' || /limit|expected/.test(e.message) && e.name === 'Error' ? 'refused: ' : 'HOST ERROR ' + e.name + ': ') + e.message) }`]],
  ruby: (code, input) => ['ruby', ['-ractive_support/all', '-e',
    `begin; puts((${code}).call(${input})); rescue StandardError => e; puts((e.class.name =~ /^(StandardError|RuntimeError|ArgumentError)$/ ? 'refused: ' : 'HOST ERROR ' + e.class.name + ': ') + e.message); end`]],
  python: (code, input) => ['python3', ['-c',
    `${pythonPrelude}\nimport datetime\ntry: print((${code})(${input}))\nexcept (EloFailure, ValueError) as e: print('refused: ' + str(e))\nexcept Exception as e: print('HOST ERROR ' + type(e).__name__ + ': ' + str(e))`]],
};

const BIG = { ruby: '{ h: 10**400 }', python: "{'h': 10**400}" };
const DAY = { ruby: '{ d: Date.new(2024, 3, 1) }', python: "{'d': datetime.date(2024, 3, 1)}" };
const NONE = { js: 'null', ruby: 'nil', python: 'None' };
const WHOLE = /^refused: .*(a whole number is one a float holds|expected Float)/m;
const shared = "let s = 'a' * 1000000, l = map(split('x' * 700, ''), fn( x ~> s )) in ";

// [what, program, the input per target, what it answers]
const CASES = [
  ['Float of a whole number no float holds', 'Float(_.h)', BIG, WHOLE],
  ['a field declared Float holding such a number', 'let T = { h: Float } in (_ |> T).h', BIG, WHOLE],
  ['such a number in a sum', '_.h + 1.5', BIG, WHOLE],
  ['the year of a date of the host', 'year(_.d)', DAY, /^2024$/m],
  ['a date of the host as a text', 'String(_.d)', DAY, /^D2024-03-01$/m],
  ['a date of the host compared', '_.d == D2024-03-01 and _.d < D2024-03-02', DAY, /^(true|True)$/m],
  ['a date of the host plus a day', 'String(_.d + P1D)', DAY, /^D2024-03-02$/m],
  ['a date of the host in a list', 'length(unique([_.d, D2024-03-01])) == 1 and [_.d] == [D2024-03-01] and sort([D2024-03-02, _.d]) == [D2024-03-01, D2024-03-02]', DAY, /^(true|True)$/m],
  ['a date of the host in a field declared Date', 'let T = { d: Date } in year((_ |> T).d)', DAY, /^2024$/m],
  ['a date of the host read as a Datetime', 'hour(Datetime(_.d)) + month(Date(_.d))', DAY, /^3$/m],
  ['unique of a value holding one long string 700 times', shared + 'length(unique([l, l, [s]]))', NONE, /^2$/m],
  ['unique tells apart long strings that differ in the middle', "let a = 'a' * 100 + 'b' + 'a' * 100, b = 'a' * 100 + 'c' + 'a' * 100 in length(unique([a, b, a, {k: a}, {k: b}, {k: a}]))", NONE, /^4$/m],
];

let failures = 0;
for (const [target, command] of Object.entries(RUN)) {
  for (const [name, source, inputs, wanted] of CASES) {
    if (!(target in inputs)) continue;
    let out;
    try {
      const [cmd, args] = command(compile(target, source), inputs[target]);
      const run = spawnSync(cmd, args, { encoding: 'utf8', timeout: 30000, maxBuffer: 64 * 1024 * 1024 });
      if (run.error && run.error.code === 'ENOENT') { console.log(`  - ${target}: not installed, skipped`); break; }
      out = (run.stdout || '') + (run.stderr || '').slice(0, 300);
    } catch (e) {
      out = 'does not compile: ' + String(e.stderr || e.message).slice(0, 200);
    }
    if (wanted.test(out)) {
      console.log(`  ✓ ${target}: ${name}`);
    } else {
      failures++;
      console.log(`  ✗ ${target}: ${name}\n      got: ${out.trim().slice(0, 200)}`);
    }
  }
}
console.log(failures === 0 ? '\nHost values: all pass' : `\nHost values: ${failures} failed`);
process.exit(failures === 0 ? 0 : 1);
