#!/usr/bin/env node
/**
 * One timezone per program (0314).
 *
 * A Date and a Datetime are calendar dates, not instants. A program is
 * compiled for one timezone, and what comes from outside is read in it:
 *
 * - NOW and TODAY are the clock of that timezone;
 * - Date(...), Datetime(...) and a field declared so convert a value that says
 *   a timezone, and take one that says none as it is written;
 * - without a timezone, it is the one of the machine, and of the session on SQL;
 * - a date of the host that has another offset and that nothing coerced is
 *   refused, since it is not a calendar date of the program.
 *
 * Every case runs on every target, and the whole of it under several
 * timezones of the machine, on which no answer may depend unless the program is
 * given none. One process per
 * target and machine timezone: the programs are compiled here, all at once.
 */
'use strict';

const { DateTime } = require('luxon');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const root = path.join(__dirname, '..', '..');
const elo = require(path.join(root, 'dist/src/index.js'));

const COMPILE = {
  js: elo.compileToJavaScript, ruby: elo.compileToRuby, python: elo.compileToPython, sql: elo.compileToSQL,
};

// 12:30+02:00 is `d`, and the same instant in UTC is `u`; 00:30+02:00 is `z`,
// which is the day before in UTC. `c` is a calendar date, `now` the clock of
// the machine and `wall` what it reads there, as a text. `n` is a Date of
// JavaScript.
const INPUT = {
  js: `{
    d: DateTime.fromISO('2024-07-01T12:30:00+02:00', { setZone: true }), u: DateTime.fromISO('2024-07-01T10:30:00Z', { zone: 'utc' }),
    z: DateTime.fromISO('2024-07-01T00:30:00+02:00', { setZone: true }), n: new Date('2024-07-01T12:30:00+02:00'),
    now: DateTime.now(), wall: WALL, t: '2024-07-01T12:30:00+02:00' }`,
  ruby: `{
    d: Time.new(2024, 7, 1, 12, 30, 0, '+02:00'), u: Time.utc(2024, 7, 1, 10, 30, 0),
    z: DateTime.new(2024, 7, 1, 0, 30, 0, '+02:00'), n: ActiveSupport::TimeZone['Asia/Tokyo'].local(2024, 7, 1, 19, 30, 0),
    r: DateTime.new(2024, 7, 1, 10, 30, 0),
    now: Time.now, wall: WALL, t: '2024-07-01T12:30:00+02:00' }`,
  python: `{
    'd': datetime.datetime(2024, 7, 1, 12, 30, tzinfo=TWO), 'u': datetime.datetime(2024, 7, 1, 10, 30, tzinfo=datetime.timezone.utc),
    'z': datetime.datetime(2024, 7, 1, 0, 30, tzinfo=TWO), 'n': datetime.datetime(2024, 7, 1, 12, 30, tzinfo=TWO),
    'now': datetime.datetime.now().astimezone(), 'wall': WALL, 't': '2024-07-01T12:30:00+02:00' }`,
  // The columns of a row: a timestamptz is an instant, as a zoned value is.
  sql: `(SELECT TIMESTAMPTZ '2024-07-01 12:30:00+02' AS d, TIMESTAMPTZ '2024-07-01 10:30:00Z' AS u,
    TIMESTAMPTZ '2024-07-01 00:30:00+02' AS z, TIMESTAMPTZ '2024-07-01 12:30:00+02' AS n,
    NULL::timestamptz AS o, DATE '2024-07-01' AS day, TIMESTAMP '2024-07-01 09:00:00' AS plain, now() AS now, WALL::text AS wall, '2024-07-01T12:30:00+02:00'::text AS t) AS input`,
};

const BXL = 'Europe/Brussels';
const NPT = 'Asia/Kathmandu';
const ALL = ['js', 'ruby', 'python', 'sql'];
const HOSTS = ['js', 'ruby', 'python'];
// An answer by the timezone of the machine.
const HOST = (utc, la, chatham) => ({ UTC: utc, 'America/Los_Angeles': la, 'Pacific/Chatham': chatham });
const REFUSED = /^refused: .*expected a date without a timezone/;
const again = 'let f = fn( x ~> Datetime(x) ), g = fn( x ~> Date(x) ) in ';

// [what, timezone of the program, program, answer, targets]
const CASES = [
  // A text
  ['a text with an offset', 'UTC', 'hour(Datetime(_.t))', '10'],
  ['a text with an offset', BXL, 'hour(Datetime(_.t))', '12'],
  ['a text with an offset', NPT, 'hour(Datetime(_.t)) * 100 + minute(Datetime(_.t))', '1615'],
  ['a text in UTC, in winter', BXL, "hour(Datetime('2024-01-15T10:00:00Z'))", '11'],
  ['a text without an offset', BXL, "hour(Datetime('2024-07-01T10:00:00'))", '10'],
  ['a text of an hour the clocks skip', BXL, "hour(Datetime('2024-03-31T02:30:00'))", '2'],
  ['a text of a day', BXL, "hour(Datetime('2024-07-01')) + day(Date('2024-07-01'))", '1'],
  // No timezone: the one of the machine, and of the session on SQL
  ['no timezone: a text with an offset', undefined, 'hour(Datetime(_.t)) * 100 + minute(Datetime(_.t))', HOST('1030', '330', '2315')],
  ['no timezone: a text in winter', undefined, "hour(Datetime('2024-01-15T10:30:00Z')) * 100 + minute(Datetime('2024-01-15T10:30:00Z'))", HOST('1030', '230', '15')],
  ['no timezone: a text without an offset', undefined, "hour(Datetime('2024-07-01T10:00:00'))", '10'],
  ['no timezone: a date of the host', undefined, 'hour(Datetime(_.d))', HOST('10', '3', '23')],
  ['no timezone: a native date of the host', undefined, 'hour(Datetime(_.n))', HOST('10', '3', '23')],
  ['no timezone: the day of a date of the host', undefined, 'day(Date(_.z))', HOST('30', '30', '1')],
  ['no timezone: a declared field', undefined, 'let T = { d: Datetime, z: Date, ... } in let r = _ |> T in hour(r.d) * 100 + day(r.z)', HOST('1030', '330', '2301'), HOSTS],
  ['no timezone: the clock', undefined, 'inMinutes(NOW - Datetime(_.wall)) < 5 and inMinutes(NOW - Datetime(_.wall)) > -5', 'true'],
  ['no timezone: the day', undefined, 'TODAY == Date(Datetime(_.wall))', 'true'],
  // A date of the host
  ['a date of the host', 'UTC', 'hour(Datetime(_.d))', '10'],
  ['a date of the host', BXL, 'hour(Datetime(_.d))', '12'],
  ['a date of the host in UTC', BXL, 'hour(Datetime(_.u))', '12'],
  ['a native date of the host', BXL, 'hour(Datetime(_.n))', '12'],
  ['the day of a date of the host', 'UTC', 'day(Date(_.z))', '30'],
  ['the day of a date of the host', BXL, 'day(Date(_.z))', '1'],
  ['the day of a native date of the host', BXL, 'Date(_.n) == D2024-07-01', 'true'],
  ['two offsets are one timezone', BXL, 'Datetime(_.d) == Datetime(_.u) and Datetime(_.t) == Datetime(_.d)', 'true'],
  ['a date of the host and a literal', BXL, 'Datetime(_.d) == D2024-07-01T12:30:00 and Datetime(_.d) > D2024-07-01', 'true'],
  // A schema
  ['a declared field', BXL, 'let T = { d: Datetime, u: Datetime, z: Date, t: Datetime, ... } in let r = _ |> T in hour(r.d) + hour(r.u) + day(r.z) + hour(r.t)', '37', HOSTS],
  ['a declared field', 'UTC', 'let T = { d: Datetime, u: Datetime, z: Date, t: Datetime, ... } in let r = _ |> T in hour(r.d) + hour(r.u) + day(r.z) + hour(r.t)', '60', HOSTS],
  ['a list of a named type', BXL, 'let D = Datetime, T = [D] in hour(first([_.d, _.t] |> T))', '12', HOSTS],
  // The clock
  ['the clock and the day', BXL, 'let t = NOW in startOfDay(t) == TODAY', 'true', HOSTS],
  ['the clock and the day', BXL, 'startOfDay(NOW) == TODAY', 'true', ['sql']],
  ['the clock and its hour', NPT, 'let t = NOW in inHours(t - startOfDay(t)) >= hour(t) and inHours(t - startOfDay(t)) < hour(t) + 1', 'true', HOSTS],
  ['now, given by the host', BXL, 'inMinutes(NOW - Datetime(_.now)) < 5 and inMinutes(NOW - Datetime(_.now)) >= 0', 'true'],
  ['now, given by the host', NPT, 'inMinutes(NOW - Datetime(_.now)) < 5 and inMinutes(NOW - Datetime(_.now)) >= 0', 'true'],
  ['today, given by the host', NPT, 'Date(_.now) == TODAY', 'true'],
  ['tomorrow and yesterday', NPT, 'TOMORROW == TODAY + P1D and YESTERDAY == TODAY - P1D and SOD == TODAY and NOW < EOD', 'true'],
  // What is a calendar date already is not converted again
  ['a converted date read again', BXL, again + 'hour(f(f(_.d))) + day(g(f(_.z)))', '13', HOSTS],
  ['a literal read as a Datetime', BXL, again + 'hour(f(D2024-07-01T10:00:00)) + hour(f(D2024-07-01))', '10', HOSTS],
  ['the clock read as a Datetime', BXL, again + 'let t = NOW in f(t) == t and g(t) == startOfDay(t) and g(TODAY) == TODAY and f(startOfDay(t) + PT1H) == startOfDay(t) + PT1H', 'true', HOSTS],
  ['a declared field given a calendar date', BXL, 'let T = { d: Datetime } in hour(({d: Datetime(_.d)} |> T).d)', '12', HOSTS],
  // Calendar arithmetic
  ['days across a change of the clocks', BXL, "inDays(Datetime('2024-04-01T00:00:00+02:00') - Datetime('2024-03-01T00:00:00+01:00'))", '31'],
  ['a duration of hours after a day', undefined, 'D2024-03-31 + PT2H30M == D2024-03-31T02:30:00 and PT12H30M + D2024-07-01 == D2024-07-01T12:30:00 and D2024-07-02 - PT1H == D2024-07-01T23:00:00', 'true'],
  ['the text of a midnight and of another hour', undefined, "String(D2024-07-01T00:00:00) == 'D2024-07-01' and String(D2024-07-01T07:00:00) == 'D2024-07-01T07:00:00' and String(D2024-07-01T16:00:00) == 'D2024-07-01T16:00:00'", 'true', HOSTS],
  // Ruby has one class for an instant in UTC and for a calendar date of Elo
  ['a DateTime of the host in UTC', BXL, 'hour(Datetime(_.r)) * 100 + day(Date(_.r))', '1201', ['ruby']],
  // A column of type timestamptz, which PostgreSQL reads in the session's timezone
  ['a column nothing coerced: a part', BXL, 'hour(_.d) * 100 + day(_.z)', '1201', ['sql']],
  ['a column nothing coerced: a day', BXL, 'startOfDay(_.z) == D2024-07-01', 'true', ['sql']],
  ['a column nothing coerced: an order', BXL, '_.d > D2024-07-01T12:29:00 and _.d < D2024-07-01T12:31:00', 'true', ['sql']],
  ['a column nothing coerced: an equality', BXL, '_.d == D2024-07-01T12:30:00 and _.d == Datetime(_.t)', 'true', ['sql']],
  ['a column nothing coerced: arithmetic', BXL, '_.d + P1D == D2024-07-02T12:30:00 and inHours(_.d - D2024-07-01T00:30:00) == 12', 'true', ['sql']],
  ['a column nothing coerced: a name', BXL, 'let x = _.d in hour(x) * 100 + hour(if true then x else NOW)', '1212', ['sql']],
  ['a column nothing coerced: the session', undefined, 'hour(_.d)', HOST('10', '3', '23'), ['sql']],
  ['a column nothing coerced: a range', BXL, '_.z in D2024-07-01 ... D2024-07-02', 'true', ['sql']],
  ['a column that says no timezone is not converted', BXL, 'hour(_.plain) * 100 + day(_.day) * 10 + hour(_.plain | _.d) + hour(_.day | D2024-07-01T08:00:00)', '919', ['sql']],
  // PostgreSQL gives the two sides of a choice one type, in the session's timezone
  ['a column or a literal: the literal', BXL, 'hour(_.o | D2024-07-01T08:00:00)', '8', ['sql']],
  ['a column or a literal: the column', BXL, 'hour(_.d | D2024-07-01T08:00:00)', '12', ['sql']],
  ['a column in a branch', BXL, 'hour(if 1 == 2 then _.d else D2024-07-01T08:00:00) * 100 + hour(if 1 == 1 then _.d else D2024-07-01T08:00:00)', '812', ['sql']],
  ['a column or a literal, named', BXL, 'let x = _.o | D2024-07-01T08:00:00, y = x in hour(y) * 100 + hour(if 1 == 2 then _.d else x)', '808', ['sql']],
  ['a column or a literal, coerced', BXL, 'hour(Datetime(_.o | D2024-07-01T08:00:00))', '8', ['sql']],
  ['a column or a day', BXL, 'startOfDay(_.o | D2024-07-01) == D2024-07-01', 'true', ['sql']],
  ['a column or a literal, in a choice in a choice', BXL, 'hour(if 1 == 1 then (_.o | (if 1 == 2 then _.d else D2024-07-01T08:00:00)) else NOW)', '8', ['sql']],
  ['a column in a list', BXL, 'hour(first([_.d, D2024-07-01T08:00:00])) * 100 + hour(last([_.d, D2024-07-01T08:00:00]))', '1208', ['sql']],
  // Not coerced
  ['an offset nothing coerced: a part', BXL, 'hour(_.d)', REFUSED, HOSTS],
  ['an offset nothing coerced: a day', 'UTC', 'startOfDay(_.z)', REFUSED, HOSTS],
  ['an offset nothing coerced: an order', BXL, '_.d < NOW', REFUSED, HOSTS],
  ['an offset nothing coerced: an equality', BXL, '_.d == D2024-07-01', REFUSED, HOSTS],
  ['an offset nothing coerced: arithmetic', BXL, '_.d + P1D == NOW', REFUSED, HOSTS],
  ['an offset nothing coerced: a text', BXL, 'String(_.d)', REFUSED, HOSTS],
  ['an offset nothing coerced: a list', BXL, 'length(unique([_.d, _.z]))', REFUSED, HOSTS],
  ['a date in UTC nothing coerced', 'UTC', 'hour(_.u)', '10', HOSTS],
];

const kept = target => CASES.filter(([, , , , targets]) => (targets || ALL).includes(target));
const code = (target, zone, source) => COMPILE[target](elo.parse(target === 'sql' ? source.replace(/\b_\./g, '') : source), { timezone: zone });

const RUN = {
  js: programs => ['node', ['-'], `const { DateTime, Duration, Interval } = require('luxon'); const input = ${INPUT.js};
    for (const f of [${programs.map(p => `() => ${p}`).join(',\n')}]) { try { console.log(String(f()(input))) } catch (e) { console.log('refused: ' + e.name + ' ' + e.message.split('\\n')[0]) } }`],
  ruby: programs => ['ruby', ['-ractive_support/all', '-'], `input = ${INPUT.ruby}
    [${programs.map(p => `-> { ${p} }`).join(',\n')}].each { |f| begin; puts(f.call.call(input).to_s); rescue StandardError => e; puts("refused: #{e.class} #{e.message.lines.first}"); end }`],
  python: programs => ['python3', ['-'], `${elo.getPrelude('python')}\nimport datetime\nTWO = datetime.timezone(datetime.timedelta(hours=2))\ninput = ${INPUT.python}
for f in [${programs.map(p => `lambda: ${p}`).join(',\n')}]:
    try: print(str(f()(input)).lower() if isinstance(f()(input), bool) else f()(input))
    except Exception as e: print('refused: ' + type(e).__name__ + ' ' + str(e))
`],
  sql: programs => ['psql', ['-h', process.env.PGHOST || 'localhost', '-U', process.env.PGUSER || 'elo', '-d', process.env.PGDATABASE || 'elo', '-tA',
    ...programs.flatMap(p => ['-c', `SELECT to_json(${p}) FROM ${INPUT.sql}`])]],
};

/** What the clock of a machine reads, as `Date(...)` or `Datetime(...)` takes it. */
const wall = zone => DateTime.now().setZone(zone).toFormat("yyyy-MM-dd'T'HH:mm:ss");

let failures = 0;
for (const machine of ['UTC', 'America/Los_Angeles', 'Pacific/Chatham']) {
  for (const target of ALL) {
    const cases = kept(target);
    // The source goes in by the standard input: it is longer than an argument may be.
    const [cmd, args, source] = RUN[target](cases.map(([, zone, source]) => code(target, zone, source))).map(part => Array.isArray(part) ? part.map(a => a.replaceAll('WALL', `'${wall(machine)}'`)) : part && part.replaceAll('WALL', `'${wall(machine)}'`));
    // libpq does not forward TZ: the timezone of a session is asked for on its own.
    const env = { ...process.env, TZ: machine, PGPASSWORD: process.env.PGPASSWORD || 'elo', PGOPTIONS: `-c TimeZone=${machine}` };
    const run = spawnSync(cmd, args, { cwd: root, env, input: source, encoding: 'utf8', timeout: 60000 });
    if (run.error && run.error.code === 'ENOENT') { console.log(`  - ${target}: not installed, skipped`); continue; }
    if (run.error) throw run.error;
    const answers = run.stdout.trim().split('\n');
    const wrong = [];
    if (answers.length !== cases.length) wrong.push(`${answers.length} answers for ${cases.length} programs: ${run.stderr.slice(0, 600)}`);
    else cases.forEach(([what, zone, source, expected], i) => {
      const wanted = expected.UTC ? expected[machine] : expected;
      const got = answers[i].replace(/^(-?\d+)\.0+$/, '$1');
      if (!(wanted instanceof RegExp ? wanted.test(got) && !/TypeError|NoMethodError/.test(got) : got === wanted)) {
        wrong.push(`${what} [${zone}]: ${source}\n        wanted ${wanted}, got ${got.slice(0, 160)}`);
      }
    });
    failures += wrong.length;
    console.log(`  ${wrong.length === 0 ? '✓' : '✗'} ${target}, machine in ${machine}: ${cases.length - wrong.length} of ${cases.length}`);
    wrong.forEach(w => console.log('      ' + w));
  }
}
// A host says its timezone to its own library, on a machine in another one.
const SAID = {
  js: ['node', `const { DateTime, Settings } = require('luxon'); Settings.defaultZone = '${NPT}'; console.log((${code('js', undefined, 'hour(Datetime(_))')})('2024-07-01T12:30:00+02:00'))`],
  ruby: ['ruby', `require 'active_support/all'; Time.zone = '${NPT}'; puts((${code('ruby', undefined, 'hour(Datetime(_))')}).call('2024-07-01T12:30:00+02:00'))`],
};
for (const [target, [cmd, source]] of Object.entries(SAID)) {
  const run = spawnSync(cmd, ['-'], { cwd: root, env: { ...process.env, TZ: 'America/Los_Angeles' }, input: source, encoding: 'utf8', timeout: 60000 });
  if (run.error && run.error.code === 'ENOENT') continue;
  const right = run.stdout.trim() === '16';
  if (!right) failures += 1;
  console.log(`  ${right ? '✓' : '✗'} ${target}, the timezone set in ${target === 'js' ? 'Luxon' : 'Time.zone'}${right ? '' : `: wanted 16, got ${run.stdout.trim()} ${run.stderr.slice(0, 300)}`}`);
}
// What a program answers: a date comes out as the instant it is in the
// timezone of the program, and says it. PostgreSQL writes a timestamptz in the
// timezone of the session, so only the instant is compared there.
const AT = '2024-07-01T12:30:00';
const ANSWERS = [
  ['a literal', `D${AT}`, '2024-07-01T12:30:00+02:00'],
  ['a converted text', "Datetime('2024-01-15T10:00:00Z')", '2024-01-15T11:00:00+01:00'],
  ['a name', `let x = D${AT} in x + PT1H`, '2024-07-01T13:30:00+02:00'],
  ['a choice', `if 1 == 1 then D${AT} else D2024-01-01T00:00:00`, '2024-07-01T12:30:00+02:00'],
  ['a boundary', `startOfDay(D${AT})`, '2024-07-01T00:00:00+02:00'],
  ['a boundary of a day', 'startOfMonth(D2024-07-14)', '2024-07-01T00:00:00+02:00'],
  ['a record', `{ a: { at: D${AT} }, b: 1 }`, { a: { at: '2024-07-01T12:30:00+02:00' }, b: 1 }],
  ['a list', `[D${AT}, D2024-01-01T00:00:00]`, ['2024-07-01T12:30:00+02:00', '2024-01-01T00:00:00+01:00']],
  ['a value used twice', `let x = { at: D${AT} } in [x, x]`, [{ at: '2024-07-01T12:30:00+02:00' }, { at: '2024-07-01T12:30:00+02:00' }], HOSTS],
  ['an hour the clocks skip', 'D2024-03-31T02:30:00', '2024-03-31T03:30:00+02:00'],
  ['the end of time', 'startOfDay(EOT)', '9999-12-31T00:00:00+01:00', HOSTS],
  ['an hour the clocks repeat', 'D2024-10-27T02:30:00', '2024-10-27T02:30:00+01:00'],
  ['the hours around it', '[D2024-10-27T01:30:00, D2024-10-27T03:30:00]', ['2024-10-27T01:30:00+02:00', '2024-10-27T03:30:00+01:00']],
  ['a column', '_.d', '2024-07-01T12:30:00+02:00', ['sql']],
  ['a column or a literal', '_.o | D2024-07-01T08:00:00', '2024-07-01T08:00:00+02:00', ['sql']],
  ['a column in a branch', 'if _.d > D2024-07-01 then _.d else NOW', '2024-07-01T12:30:00+02:00', ['sql']],
  ['a column that says no timezone', '_.plain | D2024-01-01T08:00:00', '2024-07-01T09:00:00+02:00', ['sql']],
  ['a column of days in a branch', 'if 1 == 1 then _.day else D2024-01-01T08:00:00', '2024-07-01T00:00:00+02:00', ['sql']],
  ['a column in a list', '[_.d, D2024-07-01T08:00:00]', ['2024-07-01T12:30:00+02:00', '2024-07-01T08:00:00+02:00'], ['sql']],
  ['a column, named', 'let x = _.d in x', '2024-07-01T12:30:00+02:00', ['sql']],
  ['a choice, named, in a record', 'let x = _.o | D2024-07-01T08:00:00 in { x: x, y: 1 }', { x: '2024-07-01T08:00:00+02:00', y: 1 }, ['sql']],
  ['a function', `fn( x ~> D${AT} + x )`, '2024-07-01T13:30:00+02:00', HOSTS],
];
const WRITE = {
  js: programs => ['node', ['-'], `const { DateTime, Duration, Interval } = require('luxon');
    for (const f of [${programs.join(',\n')}]) { let v = f(null); if (typeof v === 'function') v = v(Duration.fromISO('PT1H')); console.log(JSON.stringify(v)) }`],
  ruby: programs => ['ruby', ['-ractive_support/all', '-'], `[${programs.join(',\n')}].each { |f| v = f.call(nil); v = v.call(1.hour) if Proc === v; puts v.to_json }`],
  python: programs => ['python3', ['-'], `${elo.getPrelude('python')}\nimport json\nfor f in [${programs.join(',\n')}]:
    v = f(None)
    if callable(v): v = v(EloDuration.from_iso('PT1H'))
    print(json.dumps(v, default=lambda d: d.isoformat()))
`],
  sql: programs => ['psql', ['-h', process.env.PGHOST || 'localhost', '-U', process.env.PGUSER || 'elo', '-d', process.env.PGDATABASE || 'elo', '-tA',
    ...programs.flatMap(p => ['-c', `SELECT to_json(${p}) FROM ${INPUT.sql.replace('WALL', "''")}`])]],
};
const instants = (value, offsets) => JSON.stringify(value, (_, v) => {
  const m = typeof v === 'string' && /^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)(?:\.0+)?(Z|[+-]\d\d:\d\d)$/.exec(v);
  return m ? (offsets ? m[1] + m[2] : new Date(v).toISOString()) : v;
});
for (const target of ALL) {
  const cases = ANSWERS.filter(([, , , targets]) => (targets || ALL).includes(target));
  const [cmd, args, source] = WRITE[target](cases.map(([, program]) => code(target, BXL, program)));
  const env = { ...process.env, TZ: 'America/Los_Angeles', PGPASSWORD: process.env.PGPASSWORD || 'elo', PGOPTIONS: '-c TimeZone=America/Los_Angeles' };
  const run = spawnSync(cmd, args, { cwd: root, env, input: source, encoding: 'utf8', timeout: 60000 });
  if (run.error && run.error.code === 'ENOENT') continue;
  const answers = run.stdout.trim().split('\n');
  const wrong = answers.length !== cases.length ? [`${answers.length} answers for ${cases.length} programs: ${run.stderr.slice(0, 600)}`]
    : cases.flatMap(([what, program, wanted], i) => {
      const offsets = target !== 'sql';
      const got = instants(JSON.parse(answers[i]), offsets);
      return got === instants(wanted, offsets) ? [] : [`${what}: ${program}\n        wanted ${instants(wanted, offsets)}, got ${got}`];
    });
  failures += wrong.length;
  console.log(`  ${wrong.length === 0 ? '✓' : '✗'} ${target}, answers: ${cases.length - wrong.length} of ${cases.length}`);
  wrong.forEach(w => console.log('      ' + w));
}

// The hour the clocks repeat, where the offset is negative: the second one, as
// PostgreSQL has it. A range of the host with no end comes out as it went in.
{
  const NY = 'America/New_York', repeated = 'D2024-11-03T01:30:00';
  const PLAIN = {
    js: ['node', `const { DateTime, Duration, Interval } = require('luxon'); console.log((${code('js', NY, repeated)})(null).toUTC().toISO().slice(0, 16))`, '2024-11-03T06:30'],
    ruby: ['ruby', `require 'active_support/all'; r = (${code('ruby', NY, '_')}); puts [(${code('ruby', NY, repeated)}).call(nil).new_offset(0).iso8601[0, 16], [r.call((1..)), r.call((..1)), r.call((1...3))] == [(1..), (..1), (1...3)]].inspect`, '["2024-11-03T06:30", true]'],
    python: ['python3', `${elo.getPrelude('python')}\nimport datetime\nprint((${code('python', NY, repeated)})(None).astimezone(datetime.timezone.utc).isoformat()[:16])`, '2024-11-03T06:30'],
  };
  for (const [target, [cmd, source, wanted]] of Object.entries(PLAIN)) {
    const run = spawnSync(cmd, ['-'], { cwd: root, env: { ...process.env, TZ: 'Pacific/Chatham' }, input: source, encoding: 'utf8', timeout: 60000 });
    if (run.error && run.error.code === 'ENOENT') continue;
    const right = run.stdout.trim() === wanted;
    if (!right) failures += 1;
    console.log(`  ${right ? '✓' : '✗'} ${target}, the hour repeated${target === 'ruby' ? ', and a range with no end' : ''}${right ? '' : `: wanted ${wanted}, got ${run.stdout.trim()} ${run.stderr.slice(0, 300)}`}`);
  }
}

// A field of the input declared a Date or a Datetime, over a timestamptz column.
{
  const { typecheckWithAnnotations } = require(path.join(root, 'dist/src/typecheck.js'));
  const ast = elo.parse('[day(_.z), hour(_.d)]');
  const { types } = typecheckWithAnnotations(ast, { inputType: elo.parseTypeExpr ? elo.parseTypeExpr('{ z: Date, d: Datetime }') : require(path.join(root, 'dist/src/parser.js')).parseTypeExpr('{ z: Date, d: Datetime }') });
  const read = elo.compileToSQL(ast, { types, timezone: BXL }).replace(/\$1/g, 'input');
  const run = spawnSync('psql', ['-h', process.env.PGHOST || 'localhost', '-U', process.env.PGUSER || 'elo', '-d', process.env.PGDATABASE || 'elo', '-tA', '-c', `SELECT to_json(${read}) FROM ${INPUT.sql.replace('WALL', "''")}`],
    { env: { ...process.env, PGPASSWORD: process.env.PGPASSWORD || 'elo', PGOPTIONS: '-c TimeZone=America/Los_Angeles' }, encoding: 'utf8' });
  if (!run.error) {
    const right = run.stdout.trim() === '[1,12]';
    if (!right) failures += 1;
    console.log(`  ${right ? '✓' : '✗'} sql, a declared field${right ? '' : `: wanted [1,12], got ${run.stdout.trim()} ${run.stderr.slice(0, 300)} from ${read}`}`);
  }
}
console.log(failures === 0 ? '\nTimezone: all pass' : `\nTimezone: ${failures} failed`);
process.exit(failures === 0 ? 0 : 1);
