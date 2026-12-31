import { describe, it } from 'node:test';
import assert from 'node:assert';
import { resolveHelpers } from '../../src/compilers/_emit';
import { RUBY_HELPERS } from '../../src/runtime';
import { parse } from '../../src/index';
import { compileToJavaScript as withTimezone } from '../../src/index';
import { unreadRuby as compileToRuby, unreadJavaScript as compileToJavaScript, unreadSQL as compileToSQL } from '../support/unread';
import { dateLiteral, dateTimeLiteral, durationLiteral } from '../../src/ast';

/**
 * Helper to wrap code as a JS function taking _ as input
 */
function wrapJS(code: string): string {
  return `(function(_) { return ${code}; })`;
}

/**
 * Helper to wrap code as a Ruby lambda taking _ as input
 */
function wrapRuby(code: string): string {
  return `->(_) { ${code} }`;
}

/** Ruby has no typed mul(Int, Duration): scaling a duration goes through k_mul. */
const RUBY_MUL = resolveHelpers(new Set(['k_mul']), RUBY_HELPERS)
  .map(name => `${RUBY_HELPERS[name].replace(/\n\s*/g, '; ').replace(/; end/, ' end')}; `)
  .join('');
const withRubyMul = (code: string): string => `Object.new.instance_eval { ${RUBY_MUL}${wrapRuby(code)} }`;

describe('Temporal - Date Literals', () => {
  it('should parse date literal', () => {
    const ast = parse('D2024-01-15');
    assert.strictEqual(ast.type, 'date');
    if (ast.type === 'date') {
      assert.strictEqual(ast.value, '2024-01-15');
    }
  });

  it('should compile date to Ruby', () => {
    const ast = dateLiteral('2024-01-15');
    assert.strictEqual(compileToRuby(ast), wrapRuby("Date.iso8601(\"2024-01-15\", Date::GREGORIAN)"));
  });

  it('should compile date to JavaScript', () => {
    const ast = dateLiteral('2024-01-15');
    assert.strictEqual(compileToJavaScript(ast), wrapJS("DateTime.fromISO(\"2024-01-15\", { zone: \"utc\", outputCalendar: \"gregory\" })"));
  });

  it('should compile date to SQL', () => {
    const ast = dateLiteral('2024-01-15');
    assert.strictEqual(compileToSQL(ast), "DATE '2024-01-15'");
  });
});

describe('Temporal - DateTime Literals', () => {
  it('should parse datetime literal', () => {
    const ast = parse('D2024-01-15T10:30:00');
    assert.strictEqual(ast.type, 'datetime');
    if (ast.type === 'datetime') {
      assert.strictEqual(ast.value, '2024-01-15T10:30:00');
    }
  });

  it('should compile datetime to Ruby', () => {
    const ast = dateTimeLiteral('2024-01-15T10:30:00');
    assert.strictEqual(compileToRuby(ast), wrapRuby("DateTime.iso8601(\"2024-01-15T10:30:00\", Date::GREGORIAN)"));
  });

  it('should compile datetime to JavaScript', () => {
    const ast = dateTimeLiteral('2024-01-15T10:30:00');
    assert.strictEqual(compileToJavaScript(ast), wrapJS("DateTime.fromISO(\"2024-01-15T10:30:00\", { zone: \"utc\", outputCalendar: \"gregory\" })"));
  });

  it('should compile datetime to SQL', () => {
    const ast = dateTimeLiteral('2024-01-15T10:30:00');
    assert.strictEqual(compileToSQL(ast), "TIMESTAMP '2024-01-15 10:30:00'");
  });
});

describe('Temporal - Duration Literals', () => {
  it('should parse duration - days', () => {
    const ast = parse('P1D');
    assert.strictEqual(ast.type, 'duration');
    if (ast.type === 'duration') {
      assert.strictEqual(ast.value, 'P1D');
    }
  });

  it('should parse duration - hours and minutes', () => {
    const ast = parse('PT1H30M');
    assert.strictEqual(ast.type, 'duration');
    if (ast.type === 'duration') {
      assert.strictEqual(ast.value, 'PT1H30M');
    }
  });

  it('should parse duration - years, months, days', () => {
    const ast = parse('P1Y2M3D');
    assert.strictEqual(ast.type, 'duration');
    if (ast.type === 'duration') {
      assert.strictEqual(ast.value, 'P1Y2M3D');
    }
  });

  it('should parse complex duration', () => {
    const ast = parse('P1Y2M3DT4H5M6S');
    assert.strictEqual(ast.type, 'duration');
    if (ast.type === 'duration') {
      assert.strictEqual(ast.value, 'P1Y2M3DT4H5M6S');
    }
  });

  it('should compile duration to Ruby', () => {
    const ast = durationLiteral('P1D');
    assert.strictEqual(compileToRuby(ast), wrapRuby("ActiveSupport::Duration.parse(\"P1D\")"));
  });

  it('should compile duration to JavaScript', () => {
    const ast = durationLiteral('P1D');
    assert.strictEqual(compileToJavaScript(ast), wrapJS("Duration.fromISO(\"P1D\")"));
  });

  it('should compile duration to SQL', () => {
    const ast = durationLiteral('P1D');
    assert.strictEqual(compileToSQL(ast), "INTERVAL 'P1D'");
  });
});

describe('Temporal - Date Arithmetic', () => {
  it('should parse date + duration', () => {
    const ast = parse('D2024-01-15 + P1D');
    assert.strictEqual(ast.type, 'binary');
    if (ast.type === 'binary') {
      assert.strictEqual(ast.operator, '+');
      assert.strictEqual(ast.left.type, 'date');
      assert.strictEqual(ast.right.type, 'duration');
    }
  });

  it('should compile date + duration', () => {
    const ast = parse('D2024-01-15 + P1D');
    // Through a helper on both: a sum past the year 9999 is refused.
    assert.ok(compileToRuby(ast).endsWith('k_add(Date.iso8601("2024-01-15", Date::GREGORIAN), ActiveSupport::Duration.parse("P1D")) }'));
    assert.ok(compileToJavaScript(ast).endsWith('return kAdd(DateTime.fromISO("2024-01-15", { zone: "utc", outputCalendar: "gregory" }), Duration.fromISO("P1D")); })'));
    assert.strictEqual(
      compileToSQL(ast),
      "DATE '2024-01-15' + INTERVAL 'P1D'"
    );
  });

  it('should parse date - date', () => {
    const ast = parse('D2024-12-31 - D2024-01-01');
    assert.strictEqual(ast.type, 'binary');
    if (ast.type === 'binary') {
      assert.strictEqual(ast.operator, '-');
      assert.strictEqual(ast.left.type, 'date');
      assert.strictEqual(ast.right.type, 'date');
    }
  });

  it('should compile duration scaling (n * duration)', () => {
    const ast = parse('2 * P1D');
    assert.strictEqual(
      compileToJavaScript(ast),
      wrapJS("Duration.fromISO(\"P1D\").mapUnits(u => u * 2)")
    );
    assert.strictEqual(
      compileToRuby(ast),
      withRubyMul(`k_mul(2, ActiveSupport::Duration.parse("P1D"))`)
    );
    assert.strictEqual(
      compileToSQL(ast),
      "2 * INTERVAL 'P1D'"
    );
  });

  it('should compile duration scaling (duration * n)', () => {
    const ast = parse('P1D * 2');
    assert.strictEqual(
      compileToJavaScript(ast),
      wrapJS("Duration.fromISO(\"P1D\").mapUnits(u => u * 2)")
    );
    assert.strictEqual(
      compileToRuby(ast),
      withRubyMul(`k_mul(ActiveSupport::Duration.parse("P1D"), 2)`)
    );
    assert.strictEqual(
      compileToSQL(ast),
      "INTERVAL 'P1D' * 2"
    );
  });

  it('should compile duration division (duration / n)', () => {
    const ast = parse('P2D / 2');
    assert.strictEqual(
      compileToJavaScript(ast),
      wrapJS("Duration.fromMillis(Duration.fromISO(\"P2D\").toMillis() / 2)")
    );
    // Not a bare `/`: ActiveSupport divides a whole number of seconds and drops
    // the rest.
    assert.match(compileToRuby(ast), /k_div\(ActiveSupport::Duration\.parse\("P2D"\), 2\)/);
    assert.strictEqual(
      compileToSQL(ast),
      "INTERVAL 'P2D' / 2"
    );
  });
});

describe('Temporal - Date Comparisons', () => {
  it('should parse date < date', () => {
    const ast = parse('D2024-01-15 < D2024-12-31');
    assert.strictEqual(ast.type, 'binary');
    if (ast.type === 'binary') {
      assert.strictEqual(ast.operator, '<');
    }
  });

  it('should compile date comparison', () => {
    const ast = parse('D2024-01-15 < D2024-12-31');
    assert.strictEqual(
      compileToRuby(ast),
      wrapRuby("Date.iso8601(\"2024-01-15\", Date::GREGORIAN) < Date.iso8601(\"2024-12-31\", Date::GREGORIAN)")
    );
    // The untyped ordering is guarded; the call is what matters here.
    assert.match(
      compileToJavaScript(ast),
      /kLt\(DateTime\.fromISO\("2024-01-15", \{ zone: "utc", outputCalendar: "gregory" \}\), DateTime\.fromISO\("2024-12-31", \{ zone: "utc", outputCalendar: "gregory" \}\)\)/
    );
    assert.strictEqual(
      compileToSQL(ast),
      "DATE '2024-01-15' < DATE '2024-12-31'"
    );
  });
});

describe('Temporal - Complex Expressions', () => {
  it('should parse date range check', () => {
    const ast = parse('event_date >= D2024-01-01 && event_date <= D2024-01-01 + P30D');
    assert.strictEqual(ast.type, 'binary');
    if (ast.type === 'binary') {
      assert.strictEqual(ast.operator, '&&');
    }
  });

  it('should parse duration arithmetic', () => {
    const ast = parse('P1D + PT12H');
    assert.strictEqual(ast.type, 'binary');
    if (ast.type === 'binary') {
      assert.strictEqual(ast.operator, '+');
      assert.strictEqual(ast.left.type, 'duration');
      assert.strictEqual(ast.right.type, 'duration');
    }
  });

  it('should compile age check expression', () => {
    // Use _.field syntax which works across all targets
    const ast = parse('_.current_date - _.birth_date > P18Y');
    const ruby = compileToRuby(ast);
    const js = compileToJavaScript(ast);
    const sql = compileToSQL(ast);

    assert.ok(ruby.includes('P18Y'));
    assert.ok(js.includes('P18Y'));
    assert.ok(sql.includes('P18Y'));
  });
});

describe('Temporal - Temporal Keywords', () => {
  it('should parse NOW keyword', () => {
    const ast = parse('NOW');
    assert.strictEqual(ast.type, 'temporal_keyword');
    if (ast.type === 'temporal_keyword') {
      assert.strictEqual(ast.keyword, 'NOW');
    }
  });

  it('should parse TODAY keyword', () => {
    const ast = parse('TODAY');
    assert.strictEqual(ast.type, 'temporal_keyword');
    if (ast.type === 'temporal_keyword') {
      assert.strictEqual(ast.keyword, 'TODAY');
    }
  });

  it('should parse TOMORROW keyword', () => {
    const ast = parse('TOMORROW');
    assert.strictEqual(ast.type, 'temporal_keyword');
    if (ast.type === 'temporal_keyword') {
      assert.strictEqual(ast.keyword, 'TOMORROW');
    }
  });

  it('should parse YESTERDAY keyword', () => {
    const ast = parse('YESTERDAY');
    assert.strictEqual(ast.type, 'temporal_keyword');
    if (ast.type === 'temporal_keyword') {
      assert.strictEqual(ast.keyword, 'YESTERDAY');
    }
  });

  it('should compile NOW to JavaScript', () => {
    const ast = parse('NOW');
    assert.ok(compileToJavaScript(ast).endsWith(`return kNow("local"); })`));
  });

  it('should compile TODAY to JavaScript', () => {
    const ast = parse('TODAY');
    assert.ok(compileToJavaScript(ast).endsWith(`return kToday("local"); })`));
  });

  it('should compile TOMORROW to JavaScript', () => {
    const ast = parse('TOMORROW');
    // IR transforms TOMORROW to today() + P1D
    assert.ok(compileToJavaScript(ast).endsWith(`return kAdd(kToday("local"), Duration.fromISO("P1D")); })`));
  });

  it('should compile YESTERDAY to JavaScript', () => {
    const ast = parse('YESTERDAY');
    // IR transforms YESTERDAY to today() - P1D
    assert.ok(compileToJavaScript(ast).endsWith(`return kSub(kToday("local"), Duration.fromISO("P1D")); })`));
  });

  it('should compile NOW to Ruby', () => {
    const ast = parse('NOW');
    assert.ok(compileToRuby(ast).endsWith('k_now("local") }'));
  });

  it('should compile TODAY to Ruby', () => {
    const ast = parse('TODAY');
    assert.ok(compileToRuby(ast).endsWith('k_today("local") }'));
  });

  it('should compile TOMORROW to Ruby', () => {
    const ast = parse('TOMORROW');
    assert.ok(compileToRuby(ast).endsWith('k_today("local") + 1 }'));
  });

  it('should compile YESTERDAY to Ruby', () => {
    const ast = parse('YESTERDAY');
    assert.ok(compileToRuby(ast).endsWith('k_today("local") - 1 }'));
  });

  it('should compile NOW to SQL', () => {
    const ast = parse('NOW');
    assert.strictEqual(compileToSQL(ast), "elo_now(current_setting('TimeZone'))");
  });

  it('should compile TODAY to SQL', () => {
    const ast = parse('TODAY');
    assert.strictEqual(compileToSQL(ast), "elo_today(current_setting('TimeZone'))");
  });

  it('should compile TOMORROW to SQL', () => {
    const ast = parse('TOMORROW');
    assert.strictEqual(compileToSQL(ast), "elo_today(current_setting('TimeZone')) + INTERVAL '1 day'");
  });

  it('should compile YESTERDAY to SQL', () => {
    const ast = parse('YESTERDAY');
    assert.strictEqual(compileToSQL(ast), "elo_today(current_setting('TimeZone')) - INTERVAL '1 day'");
  });

  it('should use temporal keywords in expressions', () => {
    const ast = parse('TODAY > D2024-01-01');
    assert.strictEqual(ast.type, 'binary');
    if (ast.type === 'binary') {
      assert.strictEqual(ast.left.type, 'temporal_keyword');
      assert.strictEqual(ast.right.type, 'date');
    }
  });
});

describe('Temporal - Period Boundary Keywords', () => {
  // Day boundaries (SOD/EOD)
  it('should parse SOD keyword', () => {
    const ast = parse('SOD');
    assert.strictEqual(ast.type, 'temporal_keyword');
    if (ast.type === 'temporal_keyword') {
      assert.strictEqual(ast.keyword, 'SOD');
    }
  });

  it('should parse EOD keyword', () => {
    const ast = parse('EOD');
    assert.strictEqual(ast.type, 'temporal_keyword');
    if (ast.type === 'temporal_keyword') {
      assert.strictEqual(ast.keyword, 'EOD');
    }
  });

  it('should compile SOD to JavaScript', () => {
    const ast = parse('SOD');
    assert.ok(compileToJavaScript(ast).endsWith(`return kNow("local").startOf('day'); })`));
  });

  it('should compile EOD to JavaScript', () => {
    const ast = parse('EOD');
    assert.ok(compileToJavaScript(ast).endsWith(`return kNow("local").endOf('day'); })`));
  });

  it('should compile SOD to Ruby', () => {
    const ast = parse('SOD');
    assert.ok(compileToRuby(ast).endsWith('k_now("local").beginning_of_day }'));
  });

  it('should compile EOD to Ruby', () => {
    const ast = parse('EOD');
    assert.ok(compileToRuby(ast).endsWith('k_now("local").end_of_day }'));
  });

  it('should compile SOD to SQL', () => {
    const ast = parse('SOD');
    assert.strictEqual(compileToSQL(ast), "date_trunc('day', CAST(elo_now(current_setting('TimeZone')) AS timestamp))");
  });

  it('should compile EOD to SQL', () => {
    const ast = parse('EOD');
    assert.strictEqual(compileToSQL(ast), "date_trunc('day', CAST(elo_now(current_setting('TimeZone')) AS timestamp)) + INTERVAL '1 day' - INTERVAL '1 second'");
  });

  // Week boundaries (SOW/EOW)
  it('should parse SOW keyword', () => {
    const ast = parse('SOW');
    assert.strictEqual(ast.type, 'temporal_keyword');
    if (ast.type === 'temporal_keyword') {
      assert.strictEqual(ast.keyword, 'SOW');
    }
  });

  it('should parse EOW keyword', () => {
    const ast = parse('EOW');
    assert.strictEqual(ast.type, 'temporal_keyword');
    if (ast.type === 'temporal_keyword') {
      assert.strictEqual(ast.keyword, 'EOW');
    }
  });

  it('should compile SOW to JavaScript', () => {
    const ast = parse('SOW');
    assert.ok(compileToJavaScript(ast).endsWith(`return kNow("local").startOf('week'); })`));
  });

  it('should compile EOW to JavaScript', () => {
    const ast = parse('EOW');
    assert.ok(compileToJavaScript(ast).endsWith(`return kNow("local").endOf('week'); })`));
  });

  it('should compile SOW to Ruby', () => {
    const ast = parse('SOW');
    assert.ok(compileToRuby(ast).endsWith('k_now("local").beginning_of_week }'));
  });

  it('should compile EOW to Ruby', () => {
    const ast = parse('EOW');
    assert.ok(compileToRuby(ast).endsWith('k_now("local").end_of_week }'));
  });

  it('should compile SOW to SQL', () => {
    const ast = parse('SOW');
    assert.strictEqual(compileToSQL(ast), "date_trunc('week', CAST(elo_now(current_setting('TimeZone')) AS timestamp))");
  });

  it('should compile EOW to SQL', () => {
    const ast = parse('EOW');
    assert.strictEqual(compileToSQL(ast), "date_trunc('week', CAST(elo_now(current_setting('TimeZone')) AS timestamp)) + INTERVAL '7 days' - INTERVAL '1 second'");
  });

  // Month boundaries (SOM/EOM)
  it('should parse SOM keyword', () => {
    const ast = parse('SOM');
    assert.strictEqual(ast.type, 'temporal_keyword');
    if (ast.type === 'temporal_keyword') {
      assert.strictEqual(ast.keyword, 'SOM');
    }
  });

  it('should parse EOM keyword', () => {
    const ast = parse('EOM');
    assert.strictEqual(ast.type, 'temporal_keyword');
    if (ast.type === 'temporal_keyword') {
      assert.strictEqual(ast.keyword, 'EOM');
    }
  });

  it('should compile SOM to JavaScript', () => {
    const ast = parse('SOM');
    assert.ok(compileToJavaScript(ast).endsWith(`return kNow("local").startOf('month'); })`));
  });

  it('should compile EOM to JavaScript', () => {
    const ast = parse('EOM');
    assert.ok(compileToJavaScript(ast).endsWith(`return kNow("local").endOf('month'); })`));
  });

  it('should compile SOM to Ruby', () => {
    const ast = parse('SOM');
    assert.ok(compileToRuby(ast).endsWith('k_now("local").beginning_of_month }'));
  });

  it('should compile EOM to Ruby', () => {
    const ast = parse('EOM');
    assert.ok(compileToRuby(ast).endsWith('k_now("local").end_of_month }'));
  });

  it('should compile SOM to SQL', () => {
    const ast = parse('SOM');
    assert.strictEqual(compileToSQL(ast), "date_trunc('month', CAST(elo_now(current_setting('TimeZone')) AS timestamp))");
  });

  it('should compile EOM to SQL', () => {
    const ast = parse('EOM');
    assert.strictEqual(compileToSQL(ast), "date_trunc('month', CAST(elo_now(current_setting('TimeZone')) AS timestamp)) + INTERVAL '1 month' - INTERVAL '1 second'");
  });

  // Quarter boundaries (SOQ/EOQ)
  it('should parse SOQ keyword', () => {
    const ast = parse('SOQ');
    assert.strictEqual(ast.type, 'temporal_keyword');
    if (ast.type === 'temporal_keyword') {
      assert.strictEqual(ast.keyword, 'SOQ');
    }
  });

  it('should parse EOQ keyword', () => {
    const ast = parse('EOQ');
    assert.strictEqual(ast.type, 'temporal_keyword');
    if (ast.type === 'temporal_keyword') {
      assert.strictEqual(ast.keyword, 'EOQ');
    }
  });

  it('should compile SOQ to JavaScript', () => {
    const ast = parse('SOQ');
    assert.ok(compileToJavaScript(ast).endsWith(`return kNow("local").startOf('quarter'); })`));
  });

  it('should compile EOQ to JavaScript', () => {
    const ast = parse('EOQ');
    assert.ok(compileToJavaScript(ast).endsWith(`return kNow("local").endOf('quarter'); })`));
  });

  it('should compile SOQ to Ruby', () => {
    const ast = parse('SOQ');
    assert.ok(compileToRuby(ast).endsWith('k_now("local").beginning_of_quarter }'));
  });

  it('should compile EOQ to Ruby', () => {
    const ast = parse('EOQ');
    assert.ok(compileToRuby(ast).endsWith('k_now("local").end_of_quarter }'));
  });

  it('should compile SOQ to SQL', () => {
    const ast = parse('SOQ');
    assert.strictEqual(compileToSQL(ast), "date_trunc('quarter', CAST(elo_now(current_setting('TimeZone')) AS timestamp))");
  });

  it('should compile EOQ to SQL', () => {
    const ast = parse('EOQ');
    assert.strictEqual(compileToSQL(ast), "date_trunc('quarter', CAST(elo_now(current_setting('TimeZone')) AS timestamp)) + INTERVAL '3 months' - INTERVAL '1 second'");
  });

  // Year boundaries (SOY/EOY)
  it('should parse SOY keyword', () => {
    const ast = parse('SOY');
    assert.strictEqual(ast.type, 'temporal_keyword');
    if (ast.type === 'temporal_keyword') {
      assert.strictEqual(ast.keyword, 'SOY');
    }
  });

  it('should parse EOY keyword', () => {
    const ast = parse('EOY');
    assert.strictEqual(ast.type, 'temporal_keyword');
    if (ast.type === 'temporal_keyword') {
      assert.strictEqual(ast.keyword, 'EOY');
    }
  });

  it('should compile SOY to JavaScript', () => {
    const ast = parse('SOY');
    assert.ok(compileToJavaScript(ast).endsWith(`return kNow("local").startOf('year'); })`));
  });

  it('should compile EOY to JavaScript', () => {
    const ast = parse('EOY');
    assert.ok(compileToJavaScript(ast).endsWith(`return kNow("local").endOf('year'); })`));
  });

  it('should compile SOY to Ruby', () => {
    const ast = parse('SOY');
    assert.ok(compileToRuby(ast).endsWith('k_now("local").beginning_of_year }'));
  });

  it('should compile EOY to Ruby', () => {
    const ast = parse('EOY');
    assert.ok(compileToRuby(ast).endsWith('k_now("local").end_of_year }'));
  });

  it('should compile SOY to SQL', () => {
    const ast = parse('SOY');
    assert.strictEqual(compileToSQL(ast), "date_trunc('year', CAST(elo_now(current_setting('TimeZone')) AS timestamp))");
  });

  it('should compile EOY to SQL', () => {
    const ast = parse('EOY');
    assert.strictEqual(compileToSQL(ast), "date_trunc('year', CAST(elo_now(current_setting('TimeZone')) AS timestamp)) + INTERVAL '1 year' - INTERVAL '1 second'");
  });

  // Expression tests
  it('should use period boundaries in expressions', () => {
    const ast = parse('SOM <= TODAY');
    assert.strictEqual(ast.type, 'binary');
    if (ast.type === 'binary') {
      assert.strictEqual(ast.left.type, 'temporal_keyword');
      if (ast.left.type === 'temporal_keyword') {
        assert.strictEqual(ast.left.keyword, 'SOM');
      }
    }
  });

  it('should compare period boundaries', () => {
    const ast = parse('SOY < EOY');
    assert.strictEqual(ast.type, 'binary');
    if (ast.type === 'binary') {
      assert.strictEqual(ast.operator, '<');
      assert.strictEqual(ast.left.type, 'temporal_keyword');
      assert.strictEqual(ast.right.type, 'temporal_keyword');
    }
  });
});

describe('Temporal - Invalid Duration Formats (missing T for time components)', () => {
  it('should not parse P2H - hours require T prefix', () => {
    // P2H is invalid ISO 8601 - time components require T prefix (PT2H)
    // Parser reads P2 as duration, then H becomes an unexpected identifier
    assert.throws(() => parse('P2H'), /Unexpected (UPPER_)?IDENTIFIER after the end of the expression/);
  });

  it('should not parse P30M - minutes require T prefix', () => {
    // P30M is ambiguous - M after P means months, not minutes
    // For 30 minutes, use PT30M
    const ast = parse('P30M');
    // This parses as 30 months, not 30 minutes
    assert.strictEqual(ast.type, 'duration');
    if (ast.type === 'duration') {
      assert.strictEqual(ast.value, 'P30M'); // 30 months
    }
  });

  it('should not parse P1H30M - hours require T prefix', () => {
    // P1H30M is invalid - should be PT1H30M
    assert.throws(() => parse('P1H30M'), /Unexpected (UPPER_)?IDENTIFIER after the end of the expression/);
  });

  it('should not parse P2H30M - hours require T prefix', () => {
    // P2H30M is invalid - should be PT2H30M
    assert.throws(() => parse('P2H30M'), /Unexpected (UPPER_)?IDENTIFIER after the end of the expression/);
  });

  it('should not parse P1S - seconds require T prefix', () => {
    // P1S is invalid - should be PT1S
    assert.throws(() => parse('P1S'), /Unexpected (UPPER_)?IDENTIFIER after the end of the expression/);
  });

  it('should parse PT2H correctly', () => {
    // Correct format with T prefix
    const ast = parse('PT2H');
    assert.strictEqual(ast.type, 'duration');
    if (ast.type === 'duration') {
      assert.strictEqual(ast.value, 'PT2H');
    }
  });

  it('should parse PT2H30M correctly', () => {
    // Correct format with T prefix
    const ast = parse('PT2H30M');
    assert.strictEqual(ast.type, 'duration');
    if (ast.type === 'duration') {
      assert.strictEqual(ast.value, 'PT2H30M');
    }
  });

  it('should parse P1DT2H correctly - days then time', () => {
    // Correct format: 1 day and 2 hours
    const ast = parse('P1DT2H');
    assert.strictEqual(ast.type, 'duration');
    if (ast.type === 'duration') {
      assert.strictEqual(ast.value, 'P1DT2H');
    }
  });
});

describe('Temporal - Edge Cases', () => {
  it('should handle datetime with milliseconds', () => {
    const ast = parse('D2024-01-15T10:30:00.123');
    assert.strictEqual(ast.type, 'datetime');
    if (ast.type === 'datetime') {
      assert.strictEqual(ast.value, '2024-01-15T10:30:00.123');
    }
  });

  it('should handle fractional durations', () => {
    const ast = parse('PT0.5H');
    assert.strictEqual(ast.type, 'duration');
    if (ast.type === 'duration') {
      assert.strictEqual(ast.value, 'PT0.5H');
    }
  });

  it('should handle week duration', () => {
    const ast = parse('P2W');
    assert.strictEqual(ast.type, 'duration');
    if (ast.type === 'duration') {
      assert.strictEqual(ast.value, 'P2W');
    }
  });
});

describe('Temporal - a literal carries no timezone', () => {
  it('refuses Z and an offset, and says what to write', () => {
    for (const said of ['Z', '+02:00', '-0530']) {
      assert.throws(
        () => parse(`1 +\n D2024-01-15T10:30:00${said}`),
        (error: Error) => /A date literal has no timezone: write D2024-01-15T10:30:00, or Datetime\('/.test(error.message)
          && /line 2/.test(error.message),
        said
      );
    }
  });

  it('refuses it in an AST that no parser made', () => {
    for (const value of ['2024-01-15T10:30:00Z', '2024-01-15T10:30:00+02:00', '2024-W03-1T10:30z']) {
      assert.throws(() => compileToJavaScript(dateTimeLiteral(value)), /A date literal has no timezone/, value);
    }
  });

  it('reads a long value once', () => {
    const started = Date.now();
    try { compileToJavaScript(dateTimeLiteral('T0'.repeat(100000) + '\n')); } catch { /* refused or not: only the time counts */ }
    assert.ok(Date.now() - started < 1000, `${Date.now() - started} ms`);
  });

  it('still reads a duration taken from a datetime', () => {
    const ast = parse('D2024-01-15T10:30:00-P1D');
    assert.ok(ast.type === 'binary' && ast.operator === '-');
  });
});

describe('Temporal - what a host is given', () => {
  // The answer of `compile`, with a program written as one that gives a date
  const { DateTime, Duration, Interval } = require('luxon');
  const run = (source: string, options: object, input: unknown = null) =>
    new Function('DateTime', 'Duration', 'Interval', `return ${withTimezone(parse(source), options)}`)(DateTime, Duration, Interval)(input);

  it('is the instant in the timezone of the program', () => {
    const answer = run('{ at: D2024-07-15T10:00:00, all: [D2024-01-15] }', { timezone: 'Europe/Brussels' });
    assert.strictEqual(answer.at.toISO(), '2024-07-15T10:00:00.000+02:00');
    assert.strictEqual(answer.all[0].toISO(), '2024-01-15T00:00:00.000+01:00');
  });

  it('is also what a function of the program answers, however deep', () => {
    const answer = run('fn(x ~> fn(y ~> D2024-07-15T10:00:00))', { timezone: 'Europe/Brussels' })(1)(2);
    assert.strictEqual(answer.toISO(), '2024-07-15T10:00:00.000+02:00');
  });

  // Nothing tells it from a function of the program that nobody looked at (0322).
  it('is not a function of the host', () => {
    assert.throws(() => run('_.f', { timezone: 'UTC' }, { f: () => 1 }), /holds a function/);
  });

  it('is the calendar date itself for the formats of Elo', () => {
    const answer = run('D2024-07-15T10:00:00', { timezone: 'Europe/Brussels', calendarAnswer: true });
    assert.strictEqual(answer.toISO(), '2024-07-15T10:00:00.000Z');
  });
});
