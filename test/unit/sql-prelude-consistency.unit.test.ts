import { describe, it } from 'node:test';
import assert from 'node:assert';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { getPrelude } from '../../src/preludes';

/**
 * Consistency between the SQL emitters and the SQL prelude.
 *
 * The SQL compiler calls PL/pgSQL helpers — `elo_int`, `elo_patch`,
 * `elo_deep_merge`, … — that no pure SQL expression can define. They used to
 * live only in `docker/init.sql`, a dev-environment file: a host compiling Elo
 * to SQL had no way to obtain them from the compiler, and nothing checked that
 * the file and the emitters agreed. A helper called by a binding with no
 * definition installed is an `undefined function` at query time.
 *
 * `src/bindings/sql.ts` is the only place SQL helper calls are produced, so a
 * scan of its emitter strings against the prelude's `FUNCTION elo_…` names
 * pins both directions.
 */

/** Repo root, whether this test runs from `dist/test/unit` or `test/unit`. */
function repoRoot(): string {
  let dir = __dirname;
  while (!existsSync(join(dir, 'package.json'))) {
    const up = dirname(dir);
    if (up === dir) throw new Error('could not locate the repository root');
    dir = up;
  }
  return dir;
}

// The bindings, and the compiler, which writes `fail` as a branch itself.
const SQL_BINDINGS = ['src/bindings/sql.ts', 'src/compilers/sql.ts']
  .map((file) => readFileSync(join(repoRoot(), file), 'utf-8'))
  .join('\n');

/** Helper names the emitters can produce, as `call('elo_name', …)` sites. */
function emittedHelpers(): Set<string> {
  const names = new Set<string>();
  for (const match of SQL_BINDINGS.matchAll(/\bcall\('(elo_[a-z_]+)'/g)) {
    names.add(match[1]);
  }
  return names;
}

/** Helper names the prelude defines, whatever their overloads. */
function definedHelpers(): Set<string> {
  const names = new Set<string>();
  for (const match of getPrelude('sql').matchAll(
    /CREATE OR REPLACE FUNCTION\s+(elo_[a-z_]+)\s*\(/g
  )) {
    names.add(match[1]);
  }
  return names;
}

/** Whether another helper of the prelude calls this one. */
function calledInPrelude(name: string): boolean {
  return getPrelude('sql').split('CREATE OR REPLACE FUNCTION ')
    .some((definition) => !definition.startsWith(`${name}(`) && definition.replace(/--.*$/gm, '').includes(`${name}(`));
}

describe('SQL prelude consistency', () => {
  it('finds the helper calls of the emitters', () => {
    // The scan reads source: if the emitters change how they spell a call, it
    // must fail here rather than find nothing and pass everything after.
    assert.ok(emittedHelpers().size >= 15, `only ${emittedHelpers().size} helper calls found`);
  });

  it('defines runtime helpers at all', () => {
    // The prelude used to say "-- No prelude needed for SQL", which was false.
    const defined = definedHelpers();
    assert.ok(
      defined.size > 0,
      'getPrelude("sql") defines no elo_* helper, yet the SQL emitters call them'
    );
  });

  it('defines every helper the SQL emitters can call', () => {
    const defined = definedHelpers();
    const missing = [...emittedHelpers()].filter(n => !defined.has(n)).sort();
    assert.deepStrictEqual(
      missing,
      [],
      'src/bindings/sql.ts emits calls to helpers the SQL prelude does not ' +
      'define; they would be "undefined function" at query time. Define them ' +
      'in src/preludes/sql.ts.'
    );
  });

  it('defines no helper no emitter can call', () => {
    // A helper nothing emits is dead weight every host has to install.
    // Recursive helpers call themselves, so the emitter scan is not the whole
    // story: a name used inside the prelude itself counts as reachable.
    const emitted = emittedHelpers();
    const dead = [...definedHelpers()]
      .filter(n => !emitted.has(n) && !calledInPrelude(n))
      .sort();
    assert.deepStrictEqual(
      dead,
      [],
      'the SQL prelude defines helpers no emitter in src/bindings/sql.ts can ' +
      'call; drop them.'
    );
  });
});

/**
 * The prelude is what `sql-code.ts` does not decide: an emission may call
 * `elo_int`, and what `elo_int` does is PL/pgSQL. So it is enumerated here, as
 * `helper-region.unit.test.ts` does for the JavaScript helpers: what the
 * prelude defines, how, and every function and keyword its bodies use. Dynamic
 * SQL (`EXECUTE`), a definer's rights and a per-function setting are absent by
 * not being listed.
 */
describe('The SQL prelude is enumerated, not unexamined', () => {
  const PRELUDE_CALLS = new Set([
    'abs', 'array_length', 'btrim', 'coalesce', 'generate_series', 'jsonb_agg', 'jsonb_array_elements',
    'jsonb_array_length', 'jsonb_each', 'jsonb_set', 'jsonb_typeof', 'pg_typeof', 'quote_literal',
    // elo_list: the elements of a JSON array as texts, in an ARRAY(SELECT …)
    'jsonb_array_elements_text', 'array',
    // elo_read: a value of the input, checked against a declared type
    'ltrim', 'array_append', 'jsonb_object_agg', 'elo_read',
    // elo_patch: the indexes of a path, added up
    'sum', 'unnest',
    'array_to_string', 'regexp_split_to_array', 'string_to_array', 'to_jsonb', 'trunc',
    // elo_to_string: the text of a date and of a duration, which are formats
    // and fields written in the body
    'to_char', 'date_part', 'round',
    // elo_round: round(x, n) on floats
    'power', 'sign', 'floor',
    // elo_interval: the range, once its bounds are in order
    'tsrange',
    // Written in capitals in the bodies
    'greatest',
    'length', 'repeat', 'replace', 'lpad', 'rpad', 'nullif', 'position', 'left', 'substr', 'cardinality',
    // The prelude's own
    'elo_bool', 'elo_date', 'elo_datetime', 'elo_day', 'elo_deep_merge', 'elo_duration', 'elo_float', 'elo_int',
    // elo_today is the day of elo_now
    'elo_now', 'elo_patch', 'elo_position', 'elo_search', 'elo_string', 'elo_cat', 'elo_join', 'elo_to_string',
    // Not calls: syntax followed by a parenthesis
    'in', 'if', 'return', 'u',
  ]);
  const PRELUDE_KEYWORDS = new Set([
    'BEGIN', 'END', 'RAISE', 'EXCEPTION', 'NULL', 'THEN', 'RETURN', 'INTEGER', 'NUMERIC', 'TEXT', 'DOUBLE',
    'PRECISION', 'TRUE', 'FALSE', 'BOOLEAN', 'DATE', 'WHEN', 'OTHERS', 'TIMESTAMPTZ', 'TIME', 'ZONE',
    'TIMESTAMP', 'INTERVAL', 'JSONB', 'DECLARE', 'ELSIF', 'ELSE', 'COALESCE', 'NULLIF',
    'SELECT', 'FROM', 'ARRAY', 'CASE', 'REPLACE', 'LOOP', 'LENGTH', 'BIGINT', 'REPEAT',
    'SUM', 'UNNEST', 'AS', 'WHERE', 'USING', 'ERRCODE', 'WHILE', 'EXIT', 'LPAD', 'RPAD', 'POSITION', 'LEFT', 'SUBSTR', 'CARDINALITY',
    // elo_read
    'CONTINUE',
    // The clock, in elo_now alone
    'CURRENT_TIMESTAMP', 'IF', 'IS', 'NOT', 'GREATEST', 'AND', 'OR', 'IN', 'AT', 'FOR',
  ]);

  /** The prelude without its comments. */
  const text = getPrelude('sql').replace(/--.*$/gm, '');
  const DEFINITION =
    /CREATE OR REPLACE FUNCTION (\w+)\(([^)]*)\) RETURNS ([A-Z \[\]]+?) AS \$\$([\s\S]*?)\$\$ LANGUAGE (?:plpgsql|sql) (IMMUTABLE|STABLE|VOLATILE);/g;
  const definitions = [...text.matchAll(DEFINITION)].map(([, name, params, returns, body, volatility]) => ({ name, params, returns, body, volatility }));
  /** A body without its string constants: what is left is code. */
  const codeOf = (body: string) => body.replace(/'(?:[^']|'')*'/g, "''");

  it('defines functions and nothing else', () => {
    assert.ok(definitions.length >= 20, `only ${definitions.length} definitions found`);
    assert.strictEqual(text.replace(DEFINITION, '').trim(), '', 'the prelude holds something that is not a function definition');
  });

  it('only the functions that only raise are volatile', () => {
    // IMMUTABLE lets the planner call a function while it folds constants, in
    // a branch that is never taken too. That is wanted of a function that
    // answers, and not of the one that only raises.
    const volatile = definitions.filter((definition) => definition.volatility === 'VOLATILE');
    assert.deepStrictEqual(volatile.map((definition) => definition.name), ['elo_raise', 'elo_or_fail', 'elo_assertion_failed']);
  });

  it('only the functions that read the clock are stable', () => {
    // Folded into a plan, an IMMUTABLE clock would answer the day the plan was
    // made. And no other body reads one.
    const stable = definitions.filter((definition) => definition.volatility === 'STABLE');
    assert.deepStrictEqual(stable.map((definition) => definition.name), ['elo_now', 'elo_today']);
    const clocks = definitions.filter((definition) => /\bCURRENT_|\belo_now\b|\bnow\s*\(/i.test(definition.body));
    assert.deepStrictEqual(clocks.map((definition) => definition.name), ['elo_now', 'elo_today']);
  });

  it('every function is elo_*, PL/pgSQL, with no definer rights and no setting', () => {
    for (const { name, params } of definitions) {
      assert.match(name, /^elo_[a-z_]+$/, name);
      assert.match(params, /^[A-Za-z_ ,\[\]]*$/, `${name}(${params})`);
    }
    assert.doesNotMatch(text, /SECURITY\s+DEFINER|\bSET\s+\w+\s*(=|TO)\b/i);
  });

  it('the bodies call only listed functions', () => {
    for (const { name, body } of definitions) {
      const calls = [...new Set((codeOf(body).match(/\b[A-Za-z_][A-Za-z_0-9]*(?=\s*\()/g) ?? []).map(c => c.toLowerCase()))];
      const unlisted = calls.filter(c => !PRELUDE_CALLS.has(c));
      assert.deepStrictEqual(unlisted, [], `${name} calls ${unlisted.join(', ')}`);
    }
  });

  it('the bodies use only listed keywords: no EXECUTE, no PERFORM, no COPY', () => {
    for (const { name, body } of definitions) {
      const unlisted = [...new Set(codeOf(body).match(/\b[A-Z_]{2,}\b/g) ?? [])].filter(k => !PRELUDE_KEYWORDS.has(k));
      assert.deepStrictEqual(unlisted, [], `${name} uses ${unlisted.join(', ')}`);
    }
  });

  it('would notice dynamic SQL', () => {
    assert.ok(!PRELUDE_KEYWORDS.has('EXECUTE') && !PRELUDE_CALLS.has('format') && !PRELUDE_CALLS.has('query_to_xml'));
  });
});
