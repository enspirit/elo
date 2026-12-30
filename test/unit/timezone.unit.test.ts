import { describe, it } from 'node:test';
import assert from 'node:assert';
import { OTHER_NAMES } from '../../src/timezones';
import { timezoneOf } from '../../src/compilers/_validate';
import { compileToJavaScript } from '../../src/compilers/javascript';
import { compileToRuby } from '../../src/compilers/ruby';
import { compileToPython } from '../../src/compilers/python';
import { compileToSQL } from '../../src/compilers/sql';
import { parse } from '../../src/parser';

/**
 * The timezone is written in a string literal of the four targets. Each writes
 * it with its own escaper; the name is held to the characters of a name too.
 */
describe('timezoneOf', () => {
  it('is the one of the host when nothing is said', () => {
    assert.strictEqual(timezoneOf(undefined), 'local');
    assert.strictEqual(timezoneOf('local'), 'local');
  });

  it('accepts the names that exist', () => {
    for (const name of [
      'UTC', 'Europe/Brussels', 'America/Los_Angeles', 'America/Argentina/Buenos_Aires',
      'Pacific/Chatham', 'Etc/GMT+5', 'Etc/GMT-14',
    ]) {
      assert.strictEqual(timezoneOf(name), name);
    }
  });

  it('writes a name in the capitals of the database', () => {
    assert.strictEqual(timezoneOf('europe/brussels'), 'Europe/Brussels');
    assert.strictEqual(timezoneOf('utc'), 'UTC');
  });

  it('refuses a character a target would have to escape', () => {
    for (const bad of [
      "UTC'", "UTC' || (SELECT 1) || '", 'UTC"', 'UTC\\', 'UTC#{1}', 'UTC#@ivar', 'UTC#$gvar',
      'UTC\n', 'UTC ', 'UTC;DROP TABLE t', '${x}', '`x`',
    ]) {
      assert.throws(() => timezoneOf(bad), /Invalid timezone/, JSON.stringify(bad));
    }
  });

  it('refuses what is no name: an offset, a path, nothing', () => {
    for (const bad of ['', ' ', '+02:00', 'Europe Brussels', '../etc/passwd', '/UTC', 'UTC/', 'Europe//Brussels']) {
      assert.throws(() => timezoneOf(bad), /Invalid timezone/, JSON.stringify(bad));
    }
  });

  it('refuses a name no timezone has', () => {
    assert.throws(() => timezoneOf('Europe/Brussel'), /Unknown timezone: "Europe\/Brussel"/);
  });

  it('takes every name of the database, in any capitals, and gives it back as the database writes it', () => {
    for (const name of [...OTHER_NAMES, ...(Intl as unknown as { supportedValuesOf(key: string): string[] }).supportedValuesOf('timeZone'), 'UTC']) {
      assert.strictEqual(timezoneOf(name), name);
      assert.strictEqual(timezoneOf(name.toLowerCase()), name);
      assert.strictEqual(timezoneOf(name.toUpperCase()), name);
    }
    assert.strictEqual(timezoneOf('asia/kolkata'), 'Asia/Kolkata');
    assert.strictEqual(timezoneOf('gmt'), 'GMT');
  });

  it('refuses a name only JavaScript knows', () => {
    for (const name of ['IST', 'BST', 'PST', 'ist', 'CST', 'JST', 'ACT']) {
      assert.throws(() => timezoneOf(name), /Unknown timezone: .* is no name of the IANA database/, name);
    }
  });

  it('refuses what is not text', () => {
    for (const bad of [null, 0, {}, [], ['UTC'], { toString: () => 'UTC' }]) {
      assert.throws(() => timezoneOf(bad), /Invalid timezone/);
    }
  });
});

describe('The timezone reaches every target', () => {
  const targets = {
    javascript: { compile: compileToJavaScript, now: (z: string) => `kNow("${z}")` },
    ruby: { compile: compileToRuby, now: (z: string) => `k_now("${z}")` },
    python: { compile: compileToPython, now: (z: string) => `kNow("${z}")` },
    sql: { compile: compileToSQL, now: (z: string) => `elo_now('${z}')` },
  };
  const zone = 'Pacific/Chatham';
  // Every way a program reads the clock or coerces a date
  const read = '{ a: NOW, b: TODAY, c: SOW, d: Date(_.x), e: Datetime(_.x) }';
  // SQL has no types of the program
  const program = (target: string) =>
    target === 'sql' ? read : `Event = { at: Datetime, on: Date }\n[_ |> Event, ${read}]`;

  for (const [target, { compile, now }] of Object.entries(targets)) {
    it(`${target}: as an argument of the clock, the host's by default`, () => {
      assert.ok(compile(parse('NOW')).includes(target === 'sql' ? "elo_now(current_setting('TimeZone'))" : now('local')));
      assert.ok(compile(parse('NOW'), { timezone: 'UTC' }).includes(now('UTC')));
      assert.ok(compile(parse('NOW'), { timezone: zone }).includes(now(zone)));
    });

    it(`${target}: a bad name is refused when compiling`, () => {
      assert.throws(() => compile(parse('1'), { timezone: "UTC' || x || '" }), /Invalid timezone/);
    });

    // A timezone known only when the program runs is then another argument,
    // and no helper and no prelude changes.
    it(`${target}: written nowhere but as the last operand of a call`, () => {
      const code = compile(parse(program(target)), { timezone: zone });
      const written = code.split(zone).length - 1;
      const asOperand = [...code.matchAll(/\b(?:[kp]_?\w+|elo_\w+)\(|AT TIME ZONE/g)].length;
      const last = [...code.matchAll(new RegExp(`(?:, |\\(|AT TIME ZONE )["']${zone}["']`, 'g'))].length;
      assert.ok(written >= 5 && asOperand >= written, code);
      assert.strictEqual(last, written, code);
      assert.ok(!compile(parse(program(target))).includes(zone));
    });
  }
});
