#!/usr/bin/env node
/*
 * Acceptance: a decimal from the host computes as the Float it is.
 *
 * A database driver hands Ruby a BigDecimal and Python a Decimal for a numeric
 * column. Elo has one kind of number that is not an Int, the Float, and
 * JavaScript has no other: `_.d * 3` with d = 0.1 is 0.30000000000000004
 * there. Ruby computed with the BigDecimal and answered 0.3, so that
 * `_.d * 3 == 0.3` was true on Ruby and false on JavaScript and Python. The
 * matrix compares numbers to nine digits and did not see it. Here every answer
 * is compared with JavaScript's on the float, to the last digit, and must be a
 * Float.
 */
'use strict';

const { spawnSync, execFileSync } = require('node:child_process');
const path = require('node:path');

const eloc = path.join(__dirname, '..', '..', 'bin/eloc');
const compile = (target, source) => execFileSync('node', [eloc, '-t', target, '-e', source], { encoding: 'utf8' }).trim();
const pythonPrelude = execFileSync('node', [eloc, '--prelude-only', '-t', 'python'], { encoding: 'utf8' });

const CASES = [
  '_.d + _.d + _.d', '_.d * 3', '3 * _.d', '_.d + 0.2', '0.2 + _.d', '_.e - _.d', '_.e - 0.1', '_.d * _.e', '_.d / _.e', '_.e / 3',
  '-_.d + 0.3', '_.e % _.d', '_.d ^ 2', 'sum([_.d, _.d, _.d])', 'sum([_.d, 0.2])', 'avg([_.d, _.e, 0.2])',
  'let f = fn( x ~> x + x + x ) in f(_.d)', 'let f = fn( x, y ~> x * y ) in f(_.d, 3)', 'let f = fn( x, y ~> x - y ) in f(_.e, _.d)',
  'reduce([_.d, _.d, _.d], 0, fn( acc, x ~> acc + x ))', 'map([_.d, _.e], fn( x ~> x * 3 ))',
  '_.d * 3 == 0.3', '_.d + 0.2 == 0.3', '_.d + _.d + _.d > 0.3', 'String(_.d + _.d + _.d)', 'abs(_.d - _.e)', 'round(_.d * 3, 2)',
];

const show = "v => Array.isArray(v) ? '[' + v.map(show).join(',') + ']' : typeof v === 'number' ? 'Float ' + v.toPrecision(17) : typeof v + ' ' + v";
const RUN = {
  js: (code) => ['node', ['-e', `const show = ${show}; try { console.log(show((${code})({ d: 0.1, e: 0.7 }))) } catch (e) { console.log('refused: ' + e.message) }`]],
  ruby: (code) => ['ruby', ['-ractive_support/all', '-rbigdecimal', '-e',
    `show = ->(v) { Array === v ? '[' + v.map { |x| show.call(x) }.join(',') + ']' : Float === v || Integer === v ? 'Float %.16e' % v : (v == true || v == false ? 'boolean' : String === v ? 'string' : v.class.to_s) + ' ' + v.to_s }
     begin; puts show.call((${code}).call({ d: BigDecimal('0.1'), e: BigDecimal('0.7') })); rescue => e; puts 'refused: ' + e.message; end`]],
  python: (code) => ['python3', ['-c',
    `${pythonPrelude}\nfrom decimal import Decimal\ndef show(v):\n    if isinstance(v, list): return '[' + ','.join(show(x) for x in v) + ']'\n    if isinstance(v, bool): return 'boolean ' + str(v).lower()\n    if isinstance(v, (int, float)): return 'Float %.16e' % v\n    return ('string' if isinstance(v, str) else type(v).__name__) + ' ' + str(v)\ntry: print(show((${code})({'d': Decimal('0.1'), 'e': Decimal('0.7')})))\nexcept Exception as e: print('refused: ' + str(e))`]],
};
// One spelling of a float for the three: its seventeen digits as a number.
const normal = (text) => text.replace(/Float (\S+?)(?=[,\]]|$)/gm, (_, digits) => 'Float ' + Number(digits).toPrecision(17));

let failures = 0;
const answers = {};
for (const [target, command] of Object.entries(RUN)) {
  for (const source of CASES) {
    const [cmd, args] = command(compile(target, source));
    const run = spawnSync(cmd, args, { encoding: 'utf8', timeout: 20000 });
    if (run.error && run.error.code === 'ENOENT') {
      console.error(`${cmd} is not on PATH; this acceptance check needs it`);
      process.exit(1);
    }
    const answer = normal((run.stdout + run.stderr).trim());
    if (target === 'js') { answers[source] = answer; continue; }
    const ok = answer === answers[source];
    console.log(`  ${ok ? '✓' : '✗'} ${target}: ${source}`);
    if (!ok) {
      failures++;
      console.log(`    ${answer.slice(0, 120)}, and ${answers[source].slice(0, 120)} on JavaScript`);
    }
  }
}
console.log(failures === 0 ? 'Host decimals: all checks passed' : `Host decimals: ${failures} failed`);
process.exit(failures === 0 ? 0 : 1);
