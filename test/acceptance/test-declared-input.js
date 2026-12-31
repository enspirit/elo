#!/usr/bin/env node
/**
 * A declared input means the same on SQL as elsewhere (0331).
 *
 * `--input-type T` reads the input by T before the program answers from it. On
 * SQL it only chose casts: a constraint was dropped without a word, 'yes' was a
 * Bool, and a field that was not there was null. Data is not trusted, and the
 * type is what a host relies on to read it.
 *
 * Every case runs on JavaScript, Ruby and Python as well, which are what SQL is
 * held to: `[type, program, input as JSON, answer]`, where REFUSED is a failure
 * of Elo that names the path.
 */
'use strict';

const { spawnSync } = require('node:child_process');
const path = require('node:path');

const root = path.join(__dirname, '..', '..');
const elo = require(path.join(root, 'dist/src/index.js'));
const REFUSED = path => ({ path });

const CASES = [
  // One grammar per type, and not the one of a cast
  ['{ b: Bool }', '_.b', '{"b": true}', true],
  ['{ b: Bool }', '_.b', '{"b": "false"}', false],
  ['{ b: Bool }', '_.b', '{"b": "yes"}', REFUSED('.b')],
  ['{ b: Bool }', '_.b', '{"b": 1}', REFUSED('.b')],
  ['{ b: Bool }', '_.b', '{"b": null}', REFUSED('.b')],
  ['{ n: Int }', '_.n + 1', '{"n": 41}', 42],
  ['{ n: Int }', '_.n + 1', '{"n": " 41 "}', 42],
  ['{ n: Int }', '_.n + 1', '{"n": 3000000000}', 3000000001],
  ['{ n: Int }', '_.n', '{"n": 1.5}', REFUSED('.n')],
  ['{ n: Int }', '_.n', '{"n": "1.5"}', REFUSED('.n')],
  ['{ n: Int }', '_.n', '{"n": "NaN"}', REFUSED('.n')],
  ['{ n: Int }', '_.n', '{"n": "0x10"}', REFUSED('.n')],
  ['{ n: Int }', '_.n', '{"n": "1_0"}', REFUSED('.n')],
  ['{ n: Int }', '_.n', '{"n": true}', REFUSED('.n')],
  ['{ n: Int }', '_.n', `{"n": "${'9'.repeat(400)}"}`, REFUSED('.n')],
  ['{ n: Int }', '_.n', '{"n": "\\u20035"}', REFUSED('.n')],
  ['{ n: Int }', '_.n', '{"n": "\\t5\\n"}', 5],
  ['{ x: Float }', '_.x', '{"x": "\\u20035"}', REFUSED('.x')],
  ['{ x: Float }', '_.x * 2', '{"x": 9.5}', 19],
  ['{ x: Float }', '_.x * 2', '{"x": "1.25e1"}', 25],
  ['{ x: Float }', '_.x', '{"x": "Infinity"}', REFUSED('.x')],
  ['{ x: Float }', '_.x', '{"x": "nan"}', REFUSED('.x')],
  ['{ s: String }', 'upper(_.s)', '{"s": "abc"}', 'ABC'],
  ['{ s: String }', '_.s', '{"s": 12}', REFUSED('.s')],
  ['{ s: String }', '_.s', '{"s": {"a": 1}}', REFUSED('.s')],
  ['{ s: String }', '_.s', '{"s": null}', REFUSED('.s')],
  ['{ d: Date }', '_.d == D2024-01-15', '{"d": "2024-01-15"}', true],
  ['{ d: Date }', '_.d == D2024-01-15', '{"d": "2024-02-30"}', REFUSED('.d')],
  ['{ d: Date }', '_.d == D2024-01-15', '{"d": "today"}', REFUSED('.d')],
  ['{ d: Date }', '_.d == D2024-01-15', '{"d": 5}', REFUSED('.d')],
  ['{ t: Datetime }', 'hour(_.t)', '{"t": "2024-01-15T10:00:00+02:00"}', 8],
  ['{ t: Datetime }', 'hour(_.t)', '{"t": "infinity"}', REFUSED('.t')],
  ['{ t: Datetime }', 'hour(_.t)', '{"t": "2024-01-15T99:00:00"}', REFUSED('.t')],
  ['{ t: Datetime }', 'hour(_.t)', '{"t": "2024-01-15T24:00:00"}', REFUSED('.t')],
  ['{ t: Datetime }', 'hour(_.t)', '{"t": "2024-01-15T10:00:00+24:00"}', REFUSED('.t')],
  ['{ p: Duration }', '_.p == P1D', '{"p": "P1D"}', true],
  ['{ p: Duration }', '_.p == P1D', '{"p": "1 day"}', REFUSED('.p')],
  ['{ p: Duration }', '_.p == P1D', '{"p": "P"}', REFUSED('.p')],
  // A record: what is missing, what may be, and what nobody declared
  ['{ n: Int, m: Int }', '_.n', '{"n": 1}', REFUSED('.m')],
  ['{ n: Int, m :? Int }', '_.n', '{"n": 1}', 1],
  ['{ n: Int, m :? Int }', 'isNull(_.m)', '{"n": 1, "m": null}', true],
  ['{ n: Int, m :? Int }', '_.n', '{"n": 1, "m": "x"}', REFUSED('.m')],
  ['{ n: Int }', '_.n', '{"n": 1, "role": "admin"}', REFUSED('.role')],
  ['{ n: Int, ... }', '_.n', '{"n": 1, "role": "admin"}', 1],
  ['{ n: Int, ... }', '_', '{"n": "1", "role": "admin"}', { n: 1 }],
  ['{ n: Int, ...: Int }', '_', '{"n": 1, "a": "2"}', { n: 1, a: 2 }],
  ['{ n: Int, ...: Int }', '_.n', '{"n": 1, "a": "x"}', REFUSED('.a')],
  ['{ n: Int }', '_.n', '[1]', REFUSED('.')],
  ['{ n: Int }', '_.n', '"n"', REFUSED('.')],
  ['{ n: Int }', '_.n', 'null', REFUSED('.')],
  ['{ o: { n: Int } }', '_.o.n', '{"o": {"n": "7"}}', 7],
  ['{ o: { n: Int } }', '_.o.n', '{"o": {"n": "x"}}', REFUSED('.o.n')],
  ['{ o: { n: Int } }', '_.o.n', '{"o": []}', REFUSED('.o')],
  // Read as a whole, and through a name
  ['{ n: Int }', '_', '{"n": "1"}', { n: 1 }],
  ['{ n: Int }', '_', '{"n": "x"}', REFUSED('.n')],
  ['{ n: Int }', 'let x = _ in x.n + 1', '{"n": 1}', 2],
  ['{ n: Int }', 'let x = _ in x.n', '{"n": "x"}', REFUSED('.n')],
  ['{ n: Int }', '{ a: _ }', '{"n": "1"}', { a: { n: 1 } }],
  // Lists
  ['{ l: [Int] }', 'sum(_.l)', '{"l": [1, "2", 3]}', 6],
  ['{ l: [Int] }', 'length(_.l)', '{"l": []}', 0],
  ['{ l: [Int] }', 'length(_.l)', '{"l": [1, "NaN"]}', REFUSED('.l.1')],
  ['{ l: [Int] }', 'length(_.l)', '{"l": [1, null]}', REFUSED('.l.1')],
  ['{ l: [Int] }', 'length(_.l)', '{"l": 1}', REFUSED('.l')],
  ['{ l: [Bool] }', '_.l == [true, false]', '{"l": ["true", false]}', true],
  ['{ l: [Bool] }', 'length(_.l)', '{"l": ["on"]}', REFUSED('.l.0')],
  ['{ l: [Date] }', '_.l == [D2024-01-15]', '{"l": ["2024-01-15"]}', true],
  ['{ l: [Date] }', 'length(_.l)', '{"l": ["today"]}', REFUSED('.l.0')],
  ['{ n: Int, l: [{ q: Int }] }', '_.n', '{"n": 1, "l": [{"q": 1}, {"q": "x"}]}', REFUSED('.l.1.q')],
  // An input that is no record
  ['Int', '_ + 1', '"41"', 42],
  ['Int', '_ + 1', '"x"', REFUSED('.')],
  ['Int', '_ + 1', 'null', REFUSED('.')],
  ['String', 'upper(_)', '"abc"', 'ABC'],
  ['String', 'upper(_)', '12', REFUSED('.')],
  ['Bool', 'if _ then 1 else 2', '"false"', 2],
  ['[Int]', 'sum(_)', '[1, "2"]', 3],
  ['[Int]', 'sum(_)', '[1, "x"]', REFUSED('.1')],
  // Unions, null and data
  ['{ v: Int|String, n: Int }', '_.n', '{"v": "x", "n": 1}', 1],
  ['{ v: Int|String }', '_', '{"v": "5"}', { v: 5 }],
  ['{ v: Int|Bool, n: Int }', '_.n', '{"v": "x", "n": 1}', REFUSED('.v')],
  ['{ v: Date|Int|Null, n: Int }', '_.n', '{"v": null, "n": 1}', 1],
  ['{ v: [Date]|[Int], n: Int }', '_.n', '{"v": ["2024-02-30"], "n": 1}', REFUSED('.v')],
  ['{ v: Null, n: Int }', '_.n', '{"v": 1, "n": 1}', REFUSED('.v')],
  ['{ v: Any, n: Int }', '_.n', '{"v": {"a": [1]}, "n": 1}', 1],
  ['{ v: Data }', '_', '{"v": "{\\"a\\": 1}"}', { v: { a: 1 } }],
  ['{ v: Data, n: Int }', '_.n', '{"v": "{a", "n": 1}', REFUSED('.v')],
  // Names and values that would be something else in the text of a query
  ['{ s: String }', '_.s', '{"s": "a\'b\\\\c $1 {} %"}', "a'b\\c $1 {} %"],
];

// A constraint is a program, which SQL has no function for. It is refused when
// compiling, wherever it stands, and never left out; elsewhere it is checked.
const CONSTRAINED = [
  ['{ age: Int(i | i >= 18) }', '_.age', '{"age": -5}', '.age'],
  ['Int(i | i >= 18)', '_ + 1', '-5', '.'],
  ['{ n: Int, l: [Int(i | i > 0)] }', '_.n', '{"n": 1, "l": [0]}', '.l.0'],
  ['{ n: Int, ...: Int(i | i > 0) }', '_.n', '{"n": 1, "a": 0}', '.a'],
  ['{ n: Int, m :? Int(i | i > 0)|Null }', '_.n', '{"n": 1, "m": 0}', '.m'],
];

const COMPILE = { js: elo.compileToJavaScript, ruby: elo.compileToRuby, python: elo.compileToPython, sql: elo.compileToSQL };
const code = (target, type, source, more) => COMPILE[target](elo.parse(source), { inputType: type, timezone: 'UTC', ...more });
const quoted = text => `'${text.replaceAll("'", "''")}'`;
const psql = ['psql', ['-h', process.env.PGHOST || 'localhost', '-p', process.env.PGPORT || '5432', '-U', process.env.PGUSER || 'elo', '-d', process.env.PGDATABASE || 'elo', '-qtA']];

// The inputs are given apart from the programs, as data: in ELO_INPUTS, and on SQL
// as string constants. Each answers one line per case: the answer as JSON, or `refused:` and the message.
const RUN = {
  js: cases => ['node', ['-'], `const { DateTime, Duration, Interval } = require('luxon');
    const inputs = JSON.parse(process.env.ELO_INPUTS);
    for (const [i, f] of [${cases.map(([type, source]) => `() => ${code('js', type, source)}`).join(',\n')}].entries()) {
      try { console.log(JSON.stringify(f()(JSON.parse(inputs[i])))) } catch (e) { console.log('refused: ' + (e.kind ? '' : e.name) + e.message) } }`],
  ruby: cases => ['ruby', ['-ractive_support/all', '-rjson', '-'], `inputs = JSON.parse(ENV['ELO_INPUTS'])
    [${cases.map(([type, source]) => `-> { ${code('ruby', type, source)} }`).join(',\n')}].zip(inputs).each { |f, i|
      begin; puts JSON.generate(f.call.call(JSON.parse(i, symbolize_names: true))); rescue StandardError => e; puts("refused: #{e.message.lines.first}"); end }`],
  python: cases => ['python3', ['-'], `${elo.getPrelude('python')}\nimport json, os
for f, i in zip([${cases.map(([type, source]) => `lambda: ${code('python', type, source)}`).join(',\n')}], json.loads(os.environ['ELO_INPUTS'])):
    try: print(json.dumps(f()(json.loads(i))))
    except Exception as e: print('refused: ' + str(e))
`],
  sql: cases => [...psql, cases.map(([type, source, input], i) =>
    `PREPARE p${i}(jsonb) AS SELECT to_json(${code('sql', type, source)});\nEXECUTE p${i}(${quoted(input)});\n\\echo =\n`).join('')],
};

const run = ([cmd, args, input], inputs = []) => spawnSync(cmd, args, {
  cwd: root, input, encoding: 'utf8', timeout: 60000,
  env: { ...process.env, ELO_INPUTS: JSON.stringify(inputs), TZ: 'UTC', PGPASSWORD: process.env.PGPASSWORD || 'elo', PGOPTIONS: '-c TimeZone=Asia/Tokyo' },
});
/** psql writes answers and errors apart: in the order they come. */
const together = ([cmd, args, input]) => run(['sh', ['-c', '"$0" "$@" 2>&1', cmd, ...args], input]);
const sorted = value => value && typeof value === 'object' && !Array.isArray(value)
  ? Object.fromEntries(Object.keys(value).sort().map(key => [key, sorted(value[key])])) : value;

let failures = 0;
const say = (right, what, why) => {
  if (!right) failures += 1;
  if (!right) console.log(`  ✗ ${what}\n        ${why}`);
};

for (const target of Object.keys(RUN)) {
  if (target === 'sql') {
    const probe = run([...psql, 'SELECT 1;']);
    if (probe.error || probe.status !== 0) { console.log('  - sql: PostgreSQL not available, skipped'); continue; }
    const installed = run([psql[0], [...psql[1], '-v', 'ON_ERROR_STOP=1'], elo.getPrelude('sql')]);
    if (installed.status !== 0) throw new Error(`the SQL prelude does not install: ${installed.stderr}`);
  }
  const before = failures;
  const ran = target === 'sql' ? together(RUN.sql(CASES)) : run(RUN[target](CASES), CASES.map(([, , input]) => input));
  if (ran.error && ran.error.code === 'ENOENT') { console.log(`  - ${target}: not installed, skipped`); continue; }
  if (ran.error) throw ran.error;
  const answers = target === 'sql'
    ? ran.stdout.trim().split(/^=$/m).slice(0, -1).map(said => said.trim().split('\n')[0].replace(/^(psql:.*?: )?ERROR:  /, 'refused: '))
    : ran.stdout.trim().split('\n');
  if (answers.length !== CASES.length) {
    say(false, target, `${answers.length} answers for ${CASES.length} programs: ${ran.stderr.slice(0, 800)}`);
  } else {
    CASES.forEach(([type, source, input, wanted], i) => {
      const got = answers[i];
      const right = wanted && wanted.path !== undefined
        ? got.startsWith(`refused: ${wanted.path}: `)
        : !got.startsWith('refused') && JSON.stringify(sorted(JSON.parse(got || 'null'))) === JSON.stringify(sorted(wanted));
      say(right, `${target}: ${type}  ${source}  ${input.slice(0, 60)}`, `wanted ${JSON.stringify(wanted)}, got ${got.slice(0, 200)}`);
    });
  }
  console.log(`  ${failures === before ? '✓' : '✗'} ${target}: ${CASES.length - (failures - before)} of ${CASES.length}`);
}

const constrained = failures;
for (const [type, source, input, at] of CONSTRAINED) {
  const answer = run(RUN.js([[type, source]]), [input]).stdout.trim();
  say(answer.startsWith(`refused: ${at}: `), `js: ${type}`, `wanted a refusal at ${at}, got ${answer}`);
  let refusal = 'nothing';
  try { code('sql', type, source); } catch (e) { refusal = e.message; }
  say(refusal.startsWith('A constraint in the type of the input') && refusal.includes('cannot be compiled to SQL'), `sql: ${type}`, `wanted a refusal of the constraint, got ${refusal}`);
  // A host that says it checked the input itself is taken at its word.
  try { code('sql', type, source, { trustInput: true }); } catch (e) { say(false, `sql, trusted: ${type}`, e.message); }
}
console.log(`  ${failures === constrained ? '✓' : '✗'} a constraint is checked or refused, never dropped: ${CONSTRAINED.length} types`);

// `$1` bound as a row of a table, or as a value of its own type.
const ROWS = [
  ["CREATE TYPE elo_declared AS (id bigint, at timestamptz, day date, took interval, ok boolean, tags text[], price numeric)",
    '{ id: Int, at: Datetime, day: Date, took: Duration, ok: Bool, tags: [String], price: Float }',
    "ROW(7, '2024-01-15T10:00:00+02:00', '2024-01-15', '1 day 02:00:00', true, ARRAY['a', 'b'], 9.5)::elo_declared", 'elo_declared',
    "_.id == 7 and hour(_.at) == 8 and _.day == D2024-01-15 and _.took == P1DT2H and _.ok and _.tags == ['a', 'b'] and _.price * 2 == 19", 't'],
  ['CREATE TYPE elo_declared AS (id bigint, secret text)', '{ id: Int }', "ROW(7, 'x')::elo_declared", 'elo_declared', '_.id == 7', '.secret: unexpected attribute'],
  ['CREATE TYPE elo_declared AS (id bigint, secret text)', '{ id: Int, ... }', "ROW(7, 'x')::elo_declared", 'elo_declared', '_.id == 7', 't'],
  // Half past midnight in Brussels is the day before in UTC, the timezone of the program
  ['CREATE TYPE elo_declared AS (at timestamptz)', '{ at: Date }', "ROW('2024-01-15T00:30:00+02:00')::elo_declared", 'elo_declared', '_.at == D2024-01-14', 't'],
  ['CREATE TYPE elo_declared AS (id bigint)', '{ id: Int }', 'ROW(NULL)::elo_declared', 'elo_declared', '_.id == 7', '.id: expected Int, got Null'],
  ['SELECT', 'Int', '41', 'integer', '_ + 1 == 42', 't'],
  ['SELECT', '[Int]', 'ARRAY[1, 2]', 'integer[]', 'sum(_) == 3', 't'],
  ['SELECT', 'String', "'abc'", 'text', "upper(_) == 'ABC'", 't'],
  ['SELECT', 'Date', "'2024-01-15'", 'date', '_ == D2024-01-15', 't'],
];
if (run([...psql, 'SELECT 1;']).status === 0) {
  const before = failures;
  for (const [type, declared, value, bound, source, wanted] of ROWS) {
    const ran = together([...psql, `BEGIN;\n${type};\nPREPARE p(${bound}) AS SELECT ${code('sql', declared, source)};\nEXECUTE p(${value});\nROLLBACK;\n`]);
    say(ran.stdout.split('\n').some(line => line === wanted || line.endsWith(`ERROR:  ${wanted}`)), `sql, ${bound}: ${declared}  ${source}`, `wanted ${wanted}, got ${ran.stdout.trim()}`);
  }
  console.log(`  ${failures === before ? '✓' : '✗'} sql, the input bound as a row or as a value: ${ROWS.length - (failures - before)} of ${ROWS.length}`);
}

process.exit(failures === 0 ? 0 : 1);
