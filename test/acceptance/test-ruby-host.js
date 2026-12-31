#!/usr/bin/env node
/*
 * Acceptance: what a compiled program is to the Ruby process that runs it.
 *
 * The helpers of a program were `def`s of its lambda, which Ruby defines on
 * whoever runs it, each time it runs: private methods of Object at the top
 * level, public ones of the controller inside one, and a NoMethodError inside a
 * class method. The limits of the compile are written in them, so the last
 * program called gave its limits to every other, on every thread.
 */
'use strict';

const { spawnSync, execFileSync } = require('node:child_process');
const path = require('node:path');

const eloc = path.join(__dirname, '..', '..', 'bin/eloc');
const compile = (source, ...options) =>
  execFileSync('node', [eloc, '-t', 'ruby', ...options, '-e', source], { encoding: 'utf8' }).trim();

const repeat = 'let s = String(_.s) in s + s';
const answered = "fn( n ~> let s = String(n) in s + s )";
const small = ['--limit', 'maxStringLength=10'];

// [what, the programs by name, the Ruby that runs them, what it writes]
const CASES = [
  ['a program keeps its limits once another ran', { A: compile(repeat, ...small), B: compile(repeat) },
    `a = eval(A); b = eval(B); b.call({ s: 'y' }); a.call({ s: 'y' })
     p [refused { a.call({ s: 'x' * 20 }) }, refused { b.call({ s: 'x' * 20 }) }, refused { a.call({ s: 'x' * 20 }) }]`,
    '[true, false, true]'],
  ['a function that a program answered keeps its limits', { A: compile(answered, ...small), B: compile(repeat) },
    `f = eval(A).call(nil); before = refused { f.call('x' * 20) }; eval(B).call({ s: 'y' })
     p [before, refused { f.call('x' * 20) }]`,
    '[true, true]'],
  ['two threads run two programs, each under its limits', { A: compile("length(map(_.l, fn( x ~> x + x )))", ...small), B: compile(repeat) },
    `a = eval(A); b = eval(B); stop = false; wrong = 0; b.call({ s: 'y' })
     t = Thread.new { until stop; wrong += 1 if refused { b.call({ s: 'x' * 20 }) }; end }
     input = { l: ['x'] * 50_000 + ['x' * 20] }
     kept = 10.times.count { refused { a.call(input) } }
     stop = true; t.join
     p [kept, wrong]`,
    '[10, 0]'],
  ['a program defines nothing on its host', { A: compile(repeat) },
    `def k_bounded(n) = 'of the host'
     class Service; def run(input) = eval(A).call(input); end
     eval(A).call({ s: 'y' }); Service.new.run({ s: 'y' })
     p [k_bounded(1), Object.private_instance_methods(false).grep(/\\A[kp]_/), Service.instance_methods(false)]`,
    '["of the host", [:k_bounded], [:run]]'],
  ['a program runs inside a class method', { A: compile(repeat) },
    `class Rules; def self.run(input) = eval(A).call(input); end
     p Rules.run({ s: 'ab' })`,
    '"abab"'],
];

let failures = 0;
for (const [name, programs, script, wanted] of CASES) {
  const source = Object.entries(programs).map(([key, code]) => `${key} = <<'ELO'\n${code}\nELO\n`).join('') +
    `def refused; yield; false; rescue StandardError => e; raise unless e.message.include?('limit'); true; end\n${script}`;
  const run = spawnSync('ruby', ['-ractive_support/all', '-'], { input: source, encoding: 'utf8', timeout: 60000 });
  if (run.error && run.error.code === 'ENOENT') { console.log('  - ruby: not installed, skipped'); break; }
  if (run.stdout.trim() === wanted) {
    console.log(`  ✓ ruby: ${name}`);
  } else {
    failures++;
    console.log(`  ✗ ruby: ${name}\n      got: ${(run.stdout + run.stderr).trim().slice(0, 300)}`);
  }
}
console.log(failures === 0 ? '\nRuby host: all pass' : `\nRuby host: ${failures} failed`);
process.exit(failures === 0 ? 0 : 1);
