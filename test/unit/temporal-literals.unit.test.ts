import { describe, it } from 'node:test';
import assert from 'node:assert';
import { compileToJavaScript, compileToRuby, compileToPython, compileToSQL } from '../../src/index';
import { dateLiteral, dateTimeLiteral, durationLiteral, Expr } from '../../src/ast';
import { parse } from '../../src/parser';

const TARGETS = { compileToJavaScript, compileToRuby, compileToPython, compileToSQL };

/**
 * A date or duration literal is held to the grammar of the selectors when it is
 * compiled, from a source and from an AST. Each target handed the text to its
 * own parser: `PT1H1H` was NaN, one hour, a failure and two hours, and an AST
 * holding `now` read the clock of the database session.
 */
describe('Date and duration literals - one grammar', () => {
  const written: Record<string, RegExp> = {
    'PT1H1H': /PT1H1H is not a duration/,
    'P1.5Y': /is not a duration/,
    'P1DT': /is not a duration/,
    'PT1.5H': /is not a duration/,
    'PT1.1234567890S': /is not a duration/,
    'D2024-015': /D2024-015 is not a date: one is written D2024-01-15/,
    'D2024-1-5': /is not a date/,
    'D10000-01-01': /is not a date/,
    'D0000-01-01': /the calendar has no such day/,
    'D2023-02-29': /the calendar has no such day/,
    'D1500-02-29': /the calendar has no such day/,
    'D2024-04-31T10:00': /D2024-04-31T10:00 is not a datetime: the calendar has no such day/,
    'D2024-01-15T24:00': /is not a datetime: one is written/,
    'D2024-01-15T23:59:60': /is not a datetime/,
    'D2024-01-15T10': /is not a datetime/,
    'D2024-01-15T10:30:00.': /is not a datetime/,
  };
  for (const [source, refusal] of Object.entries(written)) {
    it(`refuses ${source}`, () => assert.throws(() => parse(source), refusal));
  }

  it('says where the literal is', () => {
    assert.throws(() => parse('1 +\n  PT1H1H', { file: 'rule.elo' }), /PT1H1H is not a duration: .* at line 2, column 3 of rule\.elo/);
  });

  it('accepts what the selectors read', () => {
    for (const source of ['P1W2D', 'P1WT1H', 'PT1.123456789S', 'P1Y2M3W4DT5H6M7S', 'D1600-02-29', 'D9999-12-31', 'D1582-10-10T23:59:59.999']) {
      for (const compile of Object.values(TARGETS)) assert.doesNotThrow(() => compile(parse(source)), source);
    }
  });

  const trees: Array<[string, Expr]> = [
    ...['now', 'infinity', 'epoch', 'tomorrow', '2024-01-15\n', ''].map((v): [string, Expr] => [`date ${JSON.stringify(v)}`, dateLiteral(v)]),
    ...['now', '2024-01-01T10:00:00 Europe/Paris', '2024-01-01 10:00'].map((v): [string, Expr] => [`datetime ${v}`, dateTimeLiteral(v)]),
    ...['1 day ago', '-P1D', 'P'].map((v): [string, Expr] => [`duration ${v}`, durationLiteral(v)]),
  ];
  for (const [name, ast] of trees) {
    it(`refuses the ${name} of an AST, on every target`, () => {
      for (const compile of Object.values(TARGETS)) assert.throws(() => compile(ast), /is not a (date|datetime|duration)/);
    });
  }
});
