#!/usr/bin/env node
/**
 * What PostgreSQL plans is as long as what Elo wrote (0332).
 *
 * An operand used many times is named once, as a column of a one-row subquery.
 * PostgreSQL wrote such a subquery back into the query around it, once per use,
 * so names built on one another doubled at each step, in the planner, with a
 * copy of the input in each: 0.9 MB of data on nine names took 12 GB. The text
 * Elo emits is short all along, so the plan is what this measures, at depths
 * where the plan of before is only large.
 */
'use strict';

const { spawnSync } = require('node:child_process');
const path = require('node:path');

const elo = require(path.join(__dirname, '..', '..', 'dist/src/index.js'));

const chain = (first, step) => depth => {
  const names = Array.from({ length: depth }, (_, i) => `a${i + 1} = ${step(`a${i}`)}`);
  return `let a0 = ${first}, ${names.join(', ')} in String(a${depth})`;
};
const nested = (first, step) => depth => {
  let program = first;
  for (let i = 0; i < depth; i++) program = step(program);
  return program;
};
const DAYS = 'Interval({ start: D2024-01-01, end: D2024-02-01 })';

const SHAPES = {
  'a name used twice by the next': chain('Int(_.n)', a => `${a} + ${a}`),
  'a name tested, then used': chain('trim(_.s)', a => `if startsWith(${a}, 'x') then upper(${a}) else ${a}`),
  'a record that holds the one before twice': chain('{ x: _.s }', a => `{ l: ${a}, r: ${a} }`),
  'typeOf': nested('_', a => `typeOf(${a})`),
  'sum': nested('Int(_.n)', a => `sum([1], ${a})`),
  'union': nested(DAYS, a => `union(${a}, ${DAYS})`),
  'intersection': nested(DAYS, a => `intersection(${a}, ${DAYS})`),
};

const psql = input => spawnSync('psql', ['-h', process.env.PGHOST || 'localhost', '-p', process.env.PGPORT || '5432',
  '-U', process.env.PGUSER || 'elo', '-d', process.env.PGDATABASE || 'elo', '-qtA', '-v', 'ON_ERROR_STOP=1'],
{ input, encoding: 'utf8', timeout: 60000, maxBuffer: 1 << 28, env: { ...process.env, PGPASSWORD: process.env.PGPASSWORD || 'elo' } });

const probe = psql('SELECT 1;');
if (probe.error || probe.status !== 0) {
  console.log('  - PostgreSQL not available, skipped');
  process.exit(0);
}
const installed = psql(elo.getPrelude('sql'));
if (installed.status !== 0) throw new Error(`the SQL prelude does not install: ${installed.stderr}`);

/** How long the plan is, with the input left as the parameter it is. */
function planned(source) {
  const code = elo.compileToSQL(elo.parse(source), { timezone: 'UTC' });
  const ran = psql(`SET plan_cache_mode = force_generic_plan;\nPREPARE p(jsonb) AS SELECT ${code};\nEXPLAIN (VERBOSE, COSTS OFF) EXECUTE p('{}');\n`);
  if (ran.status !== 0) throw new Error(`${source}: ${ran.stderr.slice(0, 400)}`);
  return ran.stdout.length;
}

let failures = 0;
for (const [what, shape] of Object.entries(SHAPES)) {
  const [two, four, six] = [2, 4, 6].map(depth => planned(shape(depth)));
  // Two levels more add what two levels added, give or take the indentation.
  const right = six - four < 2 * (four - two) + 200;
  if (!right) failures += 1;
  console.log(`  ${right ? '✓' : '✗'} ${what}${right ? '' : `: ${two}, ${four} and ${six} characters of plan at depth 2, 4 and 6`}`);
}
process.exit(failures === 0 ? 0 : 1);
