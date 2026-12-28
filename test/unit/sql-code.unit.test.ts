import { describe, it } from 'node:test';
import assert from 'node:assert';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import * as code from '../../src/compilers/sql-code';
import { Sql, SqlFrom, call, cast, column, binding, jsonObject, num, pathArray, str, toText, typedConstant } from '../../src/compilers/sql-code';
import { variable, memberAccess, functionCall, literal, stringLiteral } from '../../src/ast';
import { compileToSQL } from '../../src/compilers/sql';

/**
 * The SQL compiler cannot write SQL that `sql-code.ts` has no constructor for.
 *
 * TypeScript checks that when Elo is built. These tests are about the two ways
 * round a type: forging a value at run time, and a cast in the source.
 */

function repoRoot(): string {
  let dir = __dirname;
  while (!existsSync(join(dir, 'package.json'))) {
    const up = dirname(dir);
    if (up === dir) throw new Error('could not locate the repository root');
    dir = up;
  }
  return dir;
}

const read = (path: string) => readFileSync(join(repoRoot(), path), 'utf-8');

describe('An Sql value comes from a constructor', () => {
  it('cannot be made from text', () => {
    const forge = Sql as unknown as new (text: string, key?: unknown) => Sql;
    assert.throws(() => new forge('pg_read_file($1)'), /built with the constructors/);
    assert.throws(() => new forge('pg_read_file($1)', Symbol('sql-code')), /built with the constructors/);
    const forgeFrom = SqlFrom as unknown as new (text: string, key?: unknown) => SqlFrom;
    assert.throws(() => new forgeFrom('pg_class'), /built with the constructors/);
  });

  it('a look-alike is refused where it is used and where it is printed', () => {
    const fake = { text: 'pg_read_file($1)', made: true, length: 3 } as unknown as Sql;
    assert.throws(() => toText(fake), /Not an Sql value/);
    assert.throws(() => call('UPPER', fake), /Not an Sql value/);
    assert.throws(() => cast(fake, 'text'), /Not an Sql value/);
  });

  it('exports nothing that takes text and returns it as SQL', () => {
    // Every exported function, given a hostile string in every position, must
    // refuse it or write it somewhere it is not code: inside a string constant
    // or a quoted identifier.
    const hostile = `x'); SELECT pg_read_file('/etc/passwd') --`;
    const x = num(1);
    const from = code.fromList(x, 'v');
    for (const [name, fn] of Object.entries(code)) {
      if (typeof fn !== 'function' || name === 'Sql' || name === 'SqlFrom' || name === 'toText') continue;
      const arity = Math.max(fn.length, 3);
      for (let position = 0; position < arity; position++) {
        // Operands the constructor accepts everywhere but at `position`.
        for (const filler of [x, from, [[hostile, x]], [hostile], [x], 'v', true]) {
          const args: unknown[] = Array.from({ length: arity }, () => filler);
          args[position] = hostile;
          let made: unknown;
          try {
            made = (fn as (...a: unknown[]) => unknown)(...args);
          } catch {
            continue;
          }
          const text = made instanceof Sql ? toText(made) : SqlFrom.textOf(made as SqlFrom);
          // Whatever was written, the hostile text is not code in it: take the
          // string constants and quoted identifiers out and none of it is left.
          const outside = text.replace(/E?'(?:[^'\\]|''|\\.)*'/g, "''").replace(/"(?:[^"]|"")*"/g, '""');
          assert.ok(
            !outside.includes('pg_read_file') && !outside.includes('--'),
            `${name}(…) wrote its argument ${position} as code: ${text}`
          );
        }
      }
    }
  });

  it('writes a string only as a constant, under either quoting setting', () => {
    assert.strictEqual(toText(str(`a'b`)), `'a''b'`);
    assert.strictEqual(toText(str('a\\')), `E'a\\\\'`);
    assert.strictEqual(toText(typedConstant('DATE', `2020-01-01' + 1`)), `DATE '2020-01-01'' + 1'`);
  });

  it('writes a name only when it is one', () => {
    assert.strictEqual(toText(column('ts_stat', 'test')), '"ts_stat"');
    assert.throws(() => column('a"b', 'test'));
    assert.throws(() => binding('a b', 'test'));
    assert.throws(() => jsonObject([[`k', pg_sleep(1), 'x`, num(1)]], 'test'));
    assert.throws(() => pathArray([`a'`]));
    assert.throws(() => num('1; SELECT 2'));
  });
});

describe('The SQL emitters go through the constructors', () => {
  const EMITTERS = ['src/bindings/sql.ts', 'src/compilers/sql.ts'];

  for (const path of EMITTERS) {
    it(`${path} has no cast round the type`, () => {
      const source = read(path).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
      for (const escape of [/\bas\s+any\b/, /\bas\s+unknown\b/, /\bas\s+Sql\b/, /(^|[^\w])<Sql>/, /@ts-/, /\bnew\s+Sql/, /Sql\.textOf/]) {
        assert.doesNotMatch(source, escape, `${path} goes round the Sql type with ${escape}`);
      }
    });
  }

  it('only the compiler entry point turns Sql into text', () => {
    const uses = EMITTERS.map(path => (read(path).match(/\btoText\(/g) ?? []).length);
    assert.deepStrictEqual(uses, [0, 1]);
  });
});

describe('A hand-built AST gets the same SQL as a parsed one', () => {
  it('a hostile name, key or literal never reaches the output as code', () => {
    const hostile = `x'); SELECT pg_read_file('/etc/passwd') --`;
    const attempts = [
      () => compileToSQL(variable(hostile)),
      () => compileToSQL(memberAccess(variable('_'), hostile)),
      () => compileToSQL(functionCall(hostile, [literal(1)])),
      () => compileToSQL(functionCall('upper', [stringLiteral(hostile)])),
    ];
    for (const attempt of attempts) {
      let text: string;
      try {
        text = attempt();
      } catch {
        continue;
      }
      const outside = text.replace(/E?'(?:[^'\\]|''|\\.)*'/g, "''");
      assert.ok(!outside.includes('pg_read_file'), text);
    }
  });
});
