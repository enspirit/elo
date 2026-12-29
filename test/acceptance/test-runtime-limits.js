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
  ruby: (code) => ['ruby', ['-e', `begin; puts((${code}).call(nil)); rescue => e; puts 'refused: ' + e.message; end`]],
  python: (code, limits) => ['python3', ['-c',
    `${prelude('python', limits)}\ntry: print((${code})(None))\nexcept Exception as e: print('refused: ' + str(e))`]],
  sql: (code, limits) => ['psql', ['-At', '-h', process.env.PGHOST || 'localhost', '-U', process.env.PGUSER || 'elo',
    '-d', process.env.PGDATABASE || 'elo', '-c', `BEGIN; ${prelude('sql', limits)}; SELECT ${code}; ROLLBACK;`]],
};

// [what, program, the limit that refuses it, what it answers otherwise, what the refusal says]
const CASES = [
  ['a string repeated', "length('ab' * 30)", 'maxStringLength=50', /^60$/m, /String length limit \(50\).*maxStringLength/],
  ['a string padded', "length(padStart('a', 60, '-'))", 'maxStringLength=50', /^60$/m, /String length limit \(50\).*maxStringLength/],
  ['a list joined', "length(join(['a', 'b'], '-' * 40 + '-' * 40))", 'maxStringLength=50', /^82$/m, /String length limit \(50\).*maxStringLength/],
  ['a search in a text', "contains('a' * 200, 'aa' * 10)", 'maxSearchCost=100', /^(true|True|t)$/m, /Text search limit \(100\).*maxSearchCost/],
  ['a text split', "length(split('a' * 200, 'b' * 20))", 'maxSearchCost=100', /^1$/m, /Text search limit \(100\).*maxSearchCost/],
];

let failures = 0;
process.env.PGPASSWORD = process.env.PGPASSWORD || 'elo';
for (const [target, command] of Object.entries(RUN)) {
  for (const [name, source, limit, answer, refusal] of CASES) {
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
console.log(failures === 0 ? 'Runtime limits: all checks passed' : `Runtime limits: ${failures} failed`);
process.exit(failures === 0 ? 0 : 1);
