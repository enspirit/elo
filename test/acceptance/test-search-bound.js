#!/usr/bin/env node
/*
 * Acceptance: reading a text costs what its length says (task 0286).
 *
 * Two ways for one host call to run for minutes. A Float was read with
 * `\d+\.?\d*`, which tries every way to split a run of digits: 100 KB of data
 * took 12 seconds on JavaScript. And a search costs up to text times pattern,
 * in a call that worker.terminate() and statement_timeout do not interrupt.
 * This runs the emitted code on the worst inputs known, just inside the
 * limits, under a time budget. SQL runs too when a database answers.
 */
'use strict';

const { spawnSync, execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.join(__dirname, '..', '..');
const eloc = path.join(root, 'bin/eloc');
const BUDGET_MS = 3000;
const compile = (target, source) => execFileSync('node', [eloc, '-t', target, '-e', source], { encoding: 'utf8' });
const pythonPrelude = execFileSync('node', [eloc, '--prelude-only', '-t', 'python'], { encoding: 'utf8' });

const RUN = {
  js: (code) => ['node', ['-e', `try { console.log((${code})(null)) } catch (e) { console.log('refused') }`]],
  ruby: (code) => ['ruby', ['-e', `begin; puts((${code}).call(nil)); rescue => e; puts 'refused'; end`]],
  python: (code) => ['python3', ['-c', `${pythonPrelude}\ntry: print((${code})(None))\nexcept Exception: print('refused')`]],
  sql: (code) => ['psql', ['-At', '-h', process.env.PGHOST || 'localhost', '-U', process.env.PGUSER || 'elo',
    '-d', process.env.PGDATABASE || 'elo', '-c', `SELECT ${code}`]],
};
const PROGRAMS = {
  "Float of 5,000,000 digits and a letter": "Float('1' * 5000000 + 'x')",
  // 1,000,000 x 1,000: the largest product allowed, and each host's slow pattern.
  'a search whose pattern differs at the end': "contains('a' * 1000900, 'a' * 990 + 'b')",
  'a search whose pattern differs at the start': "contains('a' * 1000900, 'b' + 'a' * 990)",
  'a search whose pattern differs in the middle': "contains('a' * 1000900, 'a' * 495 + 'b' + 'a' * 495)",
  'a long pattern that differs in the middle': "contains('a' * 60000, 'a' * 10000 + 'b' + 'a' * 10000)",
};

let failures = 0;
process.env.PGPASSWORD = process.env.PGPASSWORD || 'elo';
for (const [target, command] of Object.entries(RUN)) {
  for (const [name, source] of Object.entries(PROGRAMS)) {
    const [cmd, args] = command(compile(target, source));
    const run = spawnSync(cmd, args, { encoding: 'utf8', timeout: BUDGET_MS, maxBuffer: 64 * 1024 * 1024 });
    if (run.error && run.error.code === 'ENOENT') {
      console.error(`${cmd} is not on PATH; this acceptance check needs it`);
      process.exit(1);
    }
    const wanted = source.startsWith('Float') ? /refused|expected Float/ : /^(false|False|f)$/m;
    const ok = run.signal === null && wanted.test(run.stdout + run.stderr);
    console.log(`  ${ok ? '✓' : '✗'} ${target}: ${name}`);
    if (!ok) {
      failures++;
      console.log(`    ${run.signal ? `killed: ${run.error ? run.error.code : run.signal}, budget ${BUDGET_MS} ms` : (run.stdout + run.stderr).slice(0, 200)}`);
    }
  }
}
console.log(failures === 0 ? 'Search bound: all checks passed' : `Search bound: ${failures} failed`);
process.exit(failures === 0 ? 0 : 1);
