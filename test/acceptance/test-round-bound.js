#!/usr/bin/env node
/*
 * Acceptance: the emitted Ruby and Python bound round(x, n) (GHSA-65cf).
 *
 * round(x, n) computed the integer power 10 ** n with no bound on n. Ruby and
 * Python evaluate that exactly, so the cost follows the runtime value of n: a
 * 24-character expression asks for about 10^9 digits. This runs the emitted
 * code under a time budget and fails if an interpreter is killed for taking it.
 *
 * It executes the code rather than reading it, which is why it lives here and
 * not in the unit suite: it needs ruby and python3 on PATH, as the other
 * acceptance checks do.
 */
'use strict';

const { spawnSync, execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.join(__dirname, '..', '..');
const { compileToRuby, compileToPython } = require(path.join(root, 'dist/src/index.js'));
const { parse } = require(path.join(root, 'dist/src/parser.js'));

const HUGE = 1000000000;
const BUDGET_MS = 5000;

let failures = 0;
function check(name, ok, detail) {
  console.log(`  ${ok ? '✓' : '✗'} ${name}${ok ? '' : `: ${detail}`}`);
  if (!ok) failures++;
}

function run(cmd, args) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', timeout: BUDGET_MS });
  if (r.error && r.error.code === 'ENOENT') {
    console.error(`${cmd} is not on PATH; this acceptance check needs it`);
    process.exit(1);
  }
  return r;
}

const pythonPrelude = execFileSync(
  'node', [path.join(root, 'bin/eloc'), '--prelude-only', '-t', 'python'], { encoding: 'utf8' }
);

// Ruby: the emitted expression is a lambda taking the input.
const rubyHuge = compileToRuby(parse(`round(1.5, ${HUGE})`));
const rubyRun = run('ruby', ['-e', `puts((${rubyHuge}).call(nil))`]);
check(
  `Ruby round(x, ${HUGE}) finishes within ${BUDGET_MS} ms`,
  rubyRun.signal === null,
  `killed after ${BUDGET_MS} ms: it computed 10**${HUGE}`
);

// Python: the helpers come from the prelude, the expression is a lambda.
const pyHuge = compileToPython(parse(`round(1.5, ${HUGE})`));
const pyRun = run('python3', ['-c', `${pythonPrelude}\nprint((${pyHuge})(None))`]);
check(
  `Python round(x, ${HUGE}) finishes within ${BUDGET_MS} ms`,
  pyRun.signal === null,
  `killed after ${BUDGET_MS} ms: it computed 10**${HUGE}`
);

// The bound must not change ordinary results.
const rubyOk = run('ruby', ['-e', `puts((${compileToRuby(parse('round(1.5, 2)'))}).call(nil))`]);
check('Ruby round(1.5, 2) is 1.5', rubyOk.stdout.trim() === '1.5', JSON.stringify(rubyOk.stdout));

const pyOk = run('python3', ['-c', `${pythonPrelude}\nprint((${compileToPython(parse('round(1.5, 2)'))})(None))`]);
check('Python round(1.5, 2) is 1.5', pyOk.stdout.trim() === '1.5', JSON.stringify(pyOk.stdout));

console.log(failures === 0 ? 'Round bound: all checks passed' : `Round bound: ${failures} failed`);
process.exit(failures === 0 ? 0 : 1);
