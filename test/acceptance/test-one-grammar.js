#!/usr/bin/env node
/*
 * Acceptance: a text is a number, a date or a duration on every target, or on none.
 *
 * The digits were matched by one pattern, and the rest was left to the host:
 * what is a space around a number, whether 24:00 or a 60th second is an hour,
 * what an offset of +24:00 shifts by (nothing at all, to Ruby), and which days
 * the calendar has. A fixture cannot see it, as an assertFails takes any error
 * of the host, and SQL has none. Here each text is read by each target, as a
 * field of the input and declared, and must be the value written beside it, or a
 * refusal of Elo.
 *
 * A literal is held to the same grammar when it is compiled: see
 * temporal-literals.unit.test.ts.
 */
'use strict';

const { spawnSync } = require('node:child_process');
const path = require('node:path');

const root = path.join(__dirname, '..', '..');
const elo = require(path.join(root, 'dist/src/index.js'));
const NO = null;
const SPACES = [' ', '\t', '\n', '\v', '\f', '\r'];
const NOT_SPACES = ['\u00a0', '\u2028', '\u2029', '\ufeff', '\u3000', '\u1680', '\x1c', '\x1f', '\x85', '\u200b'];

// Per selector: the text, and what String answers of its value.
const CASES = {
  Int: [
    ['12', '12'], ['-12', '-12'], ['+7', '7'], ['007', '7'],
    ...SPACES.map(s => [s + '12' + s, '12']),
    ...NOT_SPACES.flatMap(s => [[s + '12', NO], ['12' + s, NO]]),
    ['1_0', NO], ['\u0661\u0662', NO], ['1.0', NO], ['', NO], [' ', NO], ['- 1', NO], ['1 2', NO],
  ],
  Float: [
    ['1.5', '1.5'], ['.5', '0.5'], ['1.e2', '100'], ['+2.5E-1', '0.25'],
    ...SPACES.map(s => [s + '1.5' + s, '1.5']),
    ...NOT_SPACES.flatMap(s => [[s + '1.5', NO], ['1.5' + s, NO]]),
    ['.', NO], ['1e', NO], ['NaN', NO], ['0x1', NO], ['1.5.2', NO],
  ],
  Date: [
    ['2024-01-15', 'D2024-01-15'], ['2024-02-29', 'D2024-02-29'], ['0001-01-01', 'D0001-01-01'], ['9999-12-31', 'D9999-12-31'],
    // One calendar for all time: no year had a 29 February for being a hundred,
    // and October 1582 has all its days.
    ['1500-02-28', 'D1500-02-28'], ['1500-02-29', NO], ['0100-02-29', NO], ['1300-02-29', NO], ['1600-02-29', 'D1600-02-29'],
    ['1582-10-04', 'D1582-10-04'], ['1582-10-05', 'D1582-10-05'], ['1582-10-14', 'D1582-10-14'],
    ['0000-01-01', NO], ['2023-02-29', NO], ['2024-13-01', NO], ['2024-00-10', NO], ['2024-04-31', NO], ['2024-01-15\n', NO],
  ],
  Datetime: [
    ['2024-01-15', 'D2024-01-15'], ['2024-01-15T10:30', 'D2024-01-15T10:30:00'], ['2024-01-15T23:59:59', 'D2024-01-15T23:59:59'],
    ['2024-01-15T10:30:00.123456789', 'D2024-01-15T10:30:00'], ['2024-01-15T10:30:00.1234567890', NO], ['2024-01-15T10:30:00.' + '1'.repeat(31), NO],
    ['2024-01-15T24:00', NO], ['2024-01-15T24:00:00Z', NO], ['2024-01-15T25:00', NO], ['2024-01-15T10:60', NO], ['2024-01-15T23:59:60', NO], ['2024-01-15T23:59:60Z', NO],
    ['2024-01-15T10:30Z', 'D2024-01-15T10:30:00'], ['2024-01-15T10:30-05:30', 'D2024-01-15T16:00:00'],
    ['2024-01-15T10:30+14:00', 'D2024-01-14T20:30:00'], ['2024-01-15T10:30-14:00', 'D2024-01-16T00:30:00'],
    ['2024-01-15T10:30+14:01', NO], ['2024-01-15T10:30+24:00', NO], ['2024-01-15T10:30-23:59', NO], ['2024-01-15T10:30+00:60', NO],
    ['9999-12-31T23:59-14:00', NO], ['0001-01-01T00:00+14:00', NO], ['1500-02-29T10:00', NO], ['0000-01-01T10:00', NO], ['1582-10-10T10:00', 'D1582-10-10T10:00:00'],
  ],
  Duration: [
    ['P1W2D', 'P9D'], ['P1WT1H', 'P7DT1H'], ['PT1.5S', 'PT1.5S'], ['P1Y2M3W4DT5H6M7S', 'P1Y2M25DT5H6M7S'], ['PT1.500000000S', 'PT1.5S'],
    ['PT1H1H', NO], ['P1.5Y', NO], ['P1DT', NO], ['P', NO], ['PT', NO], ['PT1M1H', NO], ['PT1.5000000000S', NO], ['PT1.' + '1'.repeat(31) + 'S', NO], ['PT1S\n', NO],
  ],
};

const all = Object.entries(CASES).flatMap(([selector, cases]) => cases.map(([text, wanted]) => ({ selector, text, wanted })));
const MODES = { 'a field of the input': {}, 'a field declared String': { inputType: '{x: String}' } };
// The cases as text in ASCII, whatever the locale of the interpreter.
const written = JSON.stringify(all).replace(/[\u007f-\uffff]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
const encoded = Buffer.from(written).toString('base64');

// Each runs every case in one process, and writes one answer a line.
const RUN = {
  js: (code) => spawnSync('node', ['-e', `
const { DateTime, Duration, Interval } = require('luxon');
const f = {${Object.entries(code).map(([k, c]) => `${k}: ${c}`).join(', ')}};
for (const c of JSON.parse(Buffer.from('${encoded}', 'base64'))) {
  let r;
  try { r = '= ' + f[c.selector]({ x: c.text }); } catch (e) { r = e.kind === 'schema' ? '!' : 'HOST ERROR ' + e.message; }
  console.log(JSON.stringify(r));
}`], { cwd: root, encoding: 'utf8' }),

  ruby: (code) => spawnSync('ruby', ['-ractive_support/all', '-rbase64', '-'], { encoding: 'utf8', input: `
f = {${Object.entries(code).map(([k, c]) => `'${k}' => ${c}`).join(', ')}}
JSON.parse(Base64.decode64('${encoded}')).each do |c|
  r = begin
    '= ' + f[c['selector']].call({ x: c['text'] })
  rescue StandardError => e
    e.respond_to?(:kind) && e.kind == 'schema' ? '!' : "HOST ERROR #{e.class} #{e.message}"
  end
  puts JSON.generate(r)
end` }),

  python: (code) => spawnSync('python3', ['-'], { encoding: 'utf8', input: `${elo.getPrelude('python')}
import json, base64
f = {${Object.entries(code).map(([k, c]) => `'${k}': ${c}`).join(', ')}}
for c in json.loads(base64.b64decode('${encoded}')):
    try: r = '= ' + f[c['selector']]({'x': c['text']})
    except EloFailure as e: r = '!' if e.kind == 'schema' else 'HOST ERROR ' + str(e)
    except Exception as e: r = 'HOST ERROR ' + type(e).__name__ + ' ' + str(e)
    print(json.dumps(r))
` }),

  // A statement per case. One that fails leaves the session as it is.
  sql: (code) => {
    const input = [
      'SET client_min_messages = warning;',
      elo.getPrelude('sql'),
      ...Object.entries(code).map(([k, c]) => `PREPARE p_${k}(jsonb) AS SELECT to_jsonb('= ' || (${c}));`),
      ...JSON.parse(written).flatMap(({ selector, text }) => [
        `EXECUTE p_${selector}('${JSON.stringify({ x: text }).replace(/[\u007f-\uffff]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'))}');`,
        '\\if :ERROR',
        '\\echo ERROR :LAST_ERROR_MESSAGE',
        '\\endif',
      ]),
    ].join('\n');
    const { PGHOST = 'localhost', PGUSER = 'elo', PGDATABASE = 'elo', PGPASSWORD = 'elo' } = process.env;
    const run = spawnSync('psql', ['-q', '-t', '-A', '-h', PGHOST, '-U', PGUSER, '-d', PGDATABASE, '-f', '-'],
      { encoding: 'utf8', input, maxBuffer: 1 << 26, env: { ...process.env, PGPASSWORD } });
    const lines = (run.stdout || '').split('\n').filter(line => /^(ERROR|")/.test(line)).map(line =>
      line.startsWith('"') ? line : JSON.stringify(/^ERROR \.: expected (Int|Float|Date|Datetime|Duration)\b/.test(line) ? '!' : 'HOST ' + line));
    return { ...run, stdout: lines.join('\n') };
  },
};
const COMPILE = { js: elo.compileToJavaScript, ruby: elo.compileToRuby, python: elo.compileToPython, sql: elo.compileToSQL };

let failures = 0;
for (const [target, run] of Object.entries(RUN)) {
  for (const [mode, options] of Object.entries(MODES)) {
    const code = Object.fromEntries(Object.keys(CASES).map(selector =>
      [selector, COMPILE[target](elo.parse(`String(${selector}(_.x))`), { timezone: 'UTC', ...options })]));
    const { error, stdout, stderr } = run(code);
    if (error && error.code === 'ENOENT') { console.log(`  - ${target}: not installed, skipped`); break; }
    const answers = (stdout || '').trim().split('\n').filter(Boolean).map(line => JSON.parse(line));
    const wrong = all.flatMap(({ selector, text, wanted }, i) => {
      if (answers[i] === (wanted === NO ? '!' : '= ' + wanted)) return [];
      return [`${selector}(${JSON.stringify(text).slice(0, 60)}) answered ${answers[i]}, expected ${wanted ?? 'a refusal'}`];
    });
    if (answers.length !== all.length) wrong.unshift(`${answers.length} answers to ${all.length} texts: ${String(stderr).slice(0, 300)}`);
    failures += wrong.length;
    console.log(`  ${wrong.length === 0 ? '✓' : '✗'} ${target}: ${all.length} texts, ${mode}${wrong.length ? `, ${wrong.length} wrong` : ''}`);
    for (const line of wrong.slice(0, Number(process.env.SHOW) || 12)) console.log(`      ${line}`);
  }
}
console.log(failures === 0 ? '\nOne grammar: all pass' : `\nOne grammar: ${failures} failed`);
process.exit(failures === 0 ? 0 : 1);
