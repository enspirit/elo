#!/usr/bin/env node
/*
 * Acceptance: the two limits of the compiled code are options of the compile.
 *
 * `maxStringLength` and `maxSearchCost` are met when the code runs, so they
 * are written into what runs: the helpers JavaScript and Ruby embed, and the
 * preludes of Python and SQL. Each program is run on the four targets with
 * the default limits, which accept it, and with a limit lowered, which
 * refuses it. On SQL the prelude of the lowered limits is installed in a
 * transaction that is rolled back, so the database keeps the default one.
 */
'use strict';

const { spawnSync, execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.join(__dirname, '..', '..');
const eloc = path.join(root, 'bin/eloc');
const flags = (limits) => limits.flatMap(limit => ['--limit', limit]);
const compile = (target, source, limits) =>
  execFileSync('node', [eloc, '-t', target, '-e', source, ...flags(limits)], { encoding: 'utf8' }).trim();
const prelude = (target, limits) =>
  execFileSync('node', [eloc, '--prelude-only', '-t', target, ...flags(limits)], { encoding: 'utf8' });

const RUN = {
  js: (code) => ['node', ['-e', `try { console.log((${code})(null)) } catch (e) { console.log('refused: ' + e.message) }`]],
  ruby: (code) => ['ruby', ['-ractive_support/all', '-e', `begin; puts((${code}).call(nil)); rescue => e; puts 'refused: ' + e.message; end`]],
  python: (code, limits) => ['python3', ['-c',
    `${prelude('python', limits)}\ntry: print((${code})(None))\nexcept Exception as e: print('refused: ' + str(e))`]],
  sql: (code, limits) => ['psql', ['-At', '-h', process.env.PGHOST || 'localhost', '-U', process.env.PGUSER || 'elo',
    '-d', process.env.PGDATABASE || 'elo', '-c', `BEGIN; ${prelude('sql', limits)}; SELECT ${code}; ROLLBACK;`]],
};

// [what, program, the limit that refuses it, what it answers otherwise, what the refusal says, the targets if not all]
const CASES = [
  ['a string repeated', "length('ab' * 30)", 'maxStringLength=50', /^60$/m, /String length limit \(50\).*maxStringLength/],
  ['a string padded', "length(padStart('a', 60, '-'))", 'maxStringLength=50', /^60$/m, /String length limit \(50\).*maxStringLength/],
  ['a list joined', "length(join(['a', 'b'], '-' * 40 + '-' * 40))", 'maxStringLength=50', /^82$/m, /String length limit \(50\).*maxStringLength/],
  ['a search in a text', "contains('a' * 200, 'aa' * 10)", 'maxSearchCost=100', /^(true|True|t)$/m, /Text search limit \(100\).*maxSearchCost/],
  ['a text split', "length(split('a' * 200, 'b' * 20))", 'maxSearchCost=100', /^1$/m, /Text search limit \(100\).*maxSearchCost/],
  // What one operation builds is checked before it is built, whatever builds it.
  ['two strings added', "length('ab' * 20 + 'ab' * 20)", 'maxStringLength=50', /^80$/m, /String length limit \(50\).*maxStringLength/],
  ['two strings added, of unknown type', "let f = fn( a, b ~> a + b ) in length(f('ab' * 20, 'ab' * 20))", 'maxStringLength=50', /^80$/m, /String length limit \(50\).*maxStringLength/, ['js', 'ruby', 'python']],
  ['two strings concatenated', "length(concat('ab' * 20, 'ab' * 20))", 'maxStringLength=50', /^80$/m, /String length limit \(50\).*maxStringLength/],
  ['one occurrence replaced', "length(replace('ab' * 20, 'b', 'c' * 30))", 'maxStringLength=50', /^69$/m, /String length limit \(50\).*maxStringLength/],
  ['two lists added', "length([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29] + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29])", 'maxStringLength=50', /^60$/m, /String length limit \(50\).*maxStringLength/],
  ['two lists added, of unknown type', "let f = fn( a, b ~> a + b ) in length(f([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29]))", 'maxStringLength=50', /^60$/m, /String length limit \(50\).*maxStringLength/, ['js', 'ruby', 'python']],
  ['a list of lists flattened', "length(flat([[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29]]))", 'maxStringLength=50', /^60$/m, /String length limit \(50\).*maxStringLength/],
  // A path is followed one level per segment, by a function that calls itself.
  ['a long path patched', "isNull(patch({}, .a.a.a.a.a.a.a.a.a.a.a.a.a.a.a.a.a.a.a.a.a.a.a.a.a.a.a.a.a.a.a.a.a.a.a.a.a.a.a.a.a.a.a.a.a.a.a.a.a.a.a.a.a.a.a.a.a.a.a.a, 1))", 'maxValueDepth=50', /^(false|False|f)$/m, /Value depth limit \(50\).*maxValueDepth/, ['js', 'ruby', 'python']],
  ['functions calling one inside another', 'let twice = fn(f ~> fn(x ~> f(f(x)))) in twice(twice)(twice)(fn(x ~> x + 1))(0) + twice(twice)(fn(x ~> x + 1))(0)', 'maxRunDepth=3', /^20$/m, /Run depth limit \(3\).*maxRunDepth/, ['js', 'ruby', 'python']],
  // Through the library, which calls what it is handed: no call is written.
  ['functions running through map', 'let twice = fn(f ~> fn(x ~> f(f(x)))), each = fn(g ~> fn(x ~> first(map([x], g)))) in twice(twice)(each)(fn(x ~> x + 1))(0)', 'maxRunDepth=3', /^1$/m, /Run depth limit \(3\).*maxRunDepth/, ['js', 'ruby', 'python']],
  ['a list as a text', "length(String(['ab' * 20, 'ab' * 20]))", 'maxStringLength=50', /^88$/m, /String length limit \(50\).*maxStringLength/],
];

let failures = 0;
process.env.PGPASSWORD = process.env.PGPASSWORD || 'elo';
for (const [target, command] of Object.entries(RUN)) {
  for (const [name, source, limit, answer, refusal, targets] of CASES) {
    if (targets && !targets.includes(target)) continue;
    for (const [limits, wanted, what] of [[[], answer, 'accepted by default'], [[limit], refusal, `refused with ${limit}`]]) {
      const [cmd, args] = command(compile(target, source, limits), limits);
      const run = spawnSync(cmd, args, { encoding: 'utf8', timeout: 20000, maxBuffer: 64 * 1024 * 1024 });
      if (run.error && run.error.code === 'ENOENT') {
        console.error(`${cmd} is not on PATH; this acceptance check needs it`);
        process.exit(1);
      }
      const output = run.stdout + run.stderr;
      const ok = wanted.test(output) && (limits.length > 0 || !/refused|ERROR/.test(output));
      console.log(`  ${ok ? '✓' : '✗'} ${target}: ${name}, ${what}`);
      if (!ok) {
        failures++;
        console.log(`    ${output.replace(/\s+/g, ' ').slice(-300)}`);
      }
    }
  }
}
// A host may leave less of its stack than maxRunDepth takes: a thread of
// Python deep in its own calls, a Fiber of Ruby. The host's own error, which
// Ruby does not even make a StandardError, has to come out as one of Elo.
{
  const chain = Array.from({ length: 60 }, (_, i) => `f${i + 1} = fn(x ~> first(map([x], fn(y ~> first(map([y], fn(z ~> f${i}(z))))))))`).join(', ');
  const source = `let f0 = fn(x ~> x), ${chain} in f60(1)`;
  const SHORT = {
    python: ['python3', ['-c', `${prelude('python', [])}
import sys
sys.setrecursionlimit(100)
try: print((${compile('python', source, [])})(None))
except Exception as e: print(type(e).__name__ + ': ' + str(e))`], {}],
    ruby: ['ruby', ['-ractive_support/all', '-e', `program = ${compile('ruby', source, [])}
Fiber.new { begin; puts program.call(nil); rescue => e; puts e.class.name + ': ' + e.message; end }.resume
puts "left: #{Thread.current[:elo_running].to_i}"`], { RUBY_FIBER_VM_STACK_SIZE: '16384' }],
  };
  for (const [target, [cmd, args, env]] of Object.entries(SHORT)) {
    const run = spawnSync(cmd, args, { encoding: 'utf8', timeout: 20000, env: { ...process.env, ...env } });
    const ok = /^(Exception|RuntimeError): The functions of this program run deeper .* the stack of the host/m.test(run.stdout)
      && !/left: [1-9]/.test(run.stdout);
    console.log(`  ${ok ? '✓' : '✗'} ${target}: functions deeper than the stack of the host, refused`);
    if (!ok) {
      failures++;
      console.log(`    ${(run.stdout + run.stderr).replace(/\s+/g, ' ').slice(-300)}`);
    }
  }
}

console.log(failures === 0 ? 'Runtime limits: all checks passed' : `Runtime limits: ${failures} failed`);
process.exit(failures === 0 ? 0 : 1);
