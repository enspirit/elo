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
 * - JavaScript: `Datetime(...)`, `Date(...)` and a field declared so refused a
 *   `Date`. They read it as that instant; a Date no selector read stays the
 *   record without fields it was, as the host has not said it is a date.
 * - An instant the host gives with an offset or a zone (a Luxon DateTime, a
 *   Ruby Time or DateTime, a Python datetime) answered the hour of its own
 *   zone, and on Python could not be compared. It is that instant in UTC, as
 *   `Datetime` of a text with an offset is.
 * - JavaScript: `unique` wrote every string of a value into the key it files
 *   the value under, so a value holding one long string many times asked for a
 *   string the engine cannot make (RangeError). A long string is in the key as a number
 *   that no other string has: a hash of some of its characters gave one key to
 *   strings that differ in the others, and those were compared pairwise.
 */
'use strict';

const { spawnSync, execFileSync } = require('node:child_process');
const path = require('node:path');

const eloc = path.join(__dirname, '..', '..', 'bin/eloc');
const compile = (target, source) => execFileSync('node', [eloc, '-t', target, '-e', source], { encoding: 'utf8' }).trim();
const pythonPrelude = execFileSync('node', [eloc, '--prelude-only', '-t', 'python'], { encoding: 'utf8' });

const RUN = {
  js: (code, input) => ['node', ['-e', `const { DateTime, Duration, Interval } = require('luxon'); try { console.log((${code})(${input})) } catch (e) { console.log((e.name === 'EloFailure' || /limit|expected/.test(e.message) && e.name === 'Error' ? 'refused: ' : 'HOST ERROR ' + e.name + ': ') + e.message) }`]],
  ruby: (code, input) => ['ruby', ['-ractive_support/all', '-e',
    `begin; puts((${code}).call(${input})); rescue StandardError => e; puts((e.class.name =~ /^(StandardError|RuntimeError|ArgumentError)$/ ? 'refused: ' : 'HOST ERROR ' + e.class.name + ': ') + e.message); end`]],
  python: (code, input) => ['python3', ['-c',
    `${pythonPrelude}\nimport datetime\ntry: print((${code})(${input}))\nexcept (EloFailure, ValueError) as e: print('refused: ' + str(e))\nexcept Exception as e: print('HOST ERROR ' + type(e).__name__ + ': ' + str(e))`]],
};

const BIG = { ruby: '{ h: 10**400 }', python: "{'h': 10**400}" };
const NATIVE = { js: "{ d: new Date('2024-03-01T12:30:00+02:00') }" };
const DAY = { js: '{ d: DateTime.utc(2024, 3, 1) }', ruby: '{ d: Date.new(2024, 3, 1) }', python: "{'d': datetime.date(2024, 3, 1)}" };
const ZONED = {
  js: "{ d: DateTime.fromISO('2024-03-01T12:30:00+02:00', { setZone: true }), l: DateTime.fromISO('2024-03-01T12:30:00+02:00', { setZone: true }) }",
  ruby: "{ d: Time.new(2024, 3, 1, 12, 30, 0, '+02:00'), l: DateTime.new(2024, 3, 1, 12, 30, 0, '+02:00') }",
  python: "{'d': datetime.datetime(2024, 3, 1, 12, 30, tzinfo=datetime.timezone(datetime.timedelta(hours=2))), 'l': datetime.datetime(2024, 3, 1, 12, 30, tzinfo=datetime.timezone(datetime.timedelta(hours=2)))}",
};
const NONE = { js: 'null', ruby: 'nil', python: 'None' };
const WHOLE = /^refused: .*(a whole number is one a float holds|expected Float)/m;
// Texts of the host that differ in six characters in the middle, each one twice.
const longTexts = (n, side) => ({
  js: `{ l: Array.from({ length: ${2 * n} }, (_, i) => 'x'.repeat(${side}) + String(i % ${n}).padStart(6, '0') + 'y'.repeat(${side})) }`,
  ruby: `{ l: (0...${2 * n}).map { |i| 'x' * ${side} + (i % ${n}).to_s.rjust(6, '0') + 'y' * ${side} } }`,
  python: `{'l': ['x' * ${side} + str(i % ${n}).rjust(6, '0') + 'y' * ${side} for i in range(${2 * n})]}`,
});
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
  ['an instant of the host with an offset is that instant in UTC', '[hour(_.d), hour(_.l), minute(_.d)]', ZONED, /10[,\s]+10[,\s]+30/],
  ['an instant of the host with an offset as a text', 'String(_.d) + String(_.l)', ZONED, /^D2024-03-01T10:30:00D2024-03-01T10:30:00$/m],
  ['an instant of the host with an offset compared', '_.d > D2024-03-01T10:00:00Z and _.d < D2024-03-01T11:00:00Z and _.d == _.l and _.l == D2024-03-01T10:30:00Z', ZONED, /^(true|True)$/m],
  ['an instant of the host in a field declared Datetime', 'let T = { d: Datetime, l: Datetime } in hour((_ |> T).d) + hour((_ |> T).l)', ZONED, /^20$/m],
  // A Date of JavaScript is a Datetime where the program says so, and only there.
  ['a Date of JavaScript read by Datetime', '[hour(Datetime(_.d)), minute(Datetime(_.d)), day(Date(_.d))]', NATIVE, /10[,\s]+30[,\s]+1/],
  ['a Date of JavaScript read by Date, as a text', 'String(Date(_.d)) + String(Datetime(_.d))', NATIVE, /^D2024-03-01D2024-03-01T10:30:00$/m],
  ['a Date of JavaScript in a field declared Datetime', 'let T = { d: Datetime } in (_ |> T).d + PT30M == D2024-03-01T11:00:00Z', NATIVE, /^true$/m],
  ['a Date of JavaScript in a field declared Date', 'let T = { d: Date } in String((_ |> T).d)', NATIVE, /^D2024-03-01$/m],
  ['a Date of JavaScript no selector read is not a Datetime', 'year(_.d)', NATIVE, /^refused: expected DateTime, got Tuple/m],
  ['a Date that is no instant is not a Datetime', 'year(Datetime(_.d))', { js: '{ d: new Date(NaN) }' }, /^refused: .*expected Datetime/m],
  ['data that looks like a Date is data', 'String(_.d) + String(_.e)', { js: "{ d: { getTime: 1 }, e: Object.create(Date.prototype) }" }, /^\{getTime: 1\}\{\}$/m],
  ['an instant of the host whose UTC is off the calendar', 'year(_.d)', { python: "{'d': datetime.datetime(1, 1, 1, tzinfo=datetime.timezone(datetime.timedelta(hours=5)))}" }, /^refused: .*years 1 to 9999/m],
  ['unique of 1,500 long strings that differ in the middle', "let urls = reduce(split('x' * 1500, ''), [], fn( acc, x ~> acc + ['https://cdn.example.com/customers/acme/' + padStart(String(length(acc)), 8, '0') + '/thumbnail/large/v1/photo-main.jpg'] )) in [length(unique(urls)), length(unique(map(urls, fn( u ~> {u: u} )))), length(unique(urls + urls))]", NONE, /1500[,\s]+1500[,\s]+1500/],
  ['unique of a value holding one long string 700 times', shared + 'length(unique([l, l, [s]]))', NONE, /^2$/m],
  ['unique tells apart long strings that differ in the middle', "let a = 'a' * 100 + 'b' + 'a' * 100, b = 'a' * 100 + 'c' + 'a' * 100 in length(unique([a, b, a, {k: a}, {k: b}, {k: a}]))", NONE, /^4$/m],
  ['unique of 3,000 texts of 50,000 characters that differ in the middle', 'length(unique(_.l))', longTexts(1500, 25000), /^1500$/m],
  ['unique of records holding such texts', 'length(unique(map(_.l, fn( s ~> {k: [s]} ))))', longTexts(1500, 25000), /^1500$/m],
];

let failures = 0;
for (const [target, command] of Object.entries(RUN)) {
  for (const [name, source, inputs, wanted] of CASES) {
    if (!(target in inputs)) continue;
    let out;
    try {
      const [cmd, args] = command(compile(target, source), inputs[target]);
      const run = spawnSync(cmd, args, { cwd: path.join(__dirname, '..', '..'), encoding: 'utf8', timeout: 30000, maxBuffer: 64 * 1024 * 1024 });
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
