import { describe, it } from 'node:test';
import assert from 'node:assert';
import * as sql from '../../src/compilers/sql-code';
import { column, binding, jsonObject, num, pathArray, str, toText, typedConstant } from '../../src/compilers/sql-code';
import { variable, memberAccess, functionCall, literal, stringLiteral } from '../../src/ast';
import { compileToSQL } from '../../src/compilers/sql';

/**
 * The SQL compiler cannot write SQL that `sql-code.ts` has no constructor for.
 *
 * TypeScript checks that when Elo is built, and `code-contract.unit.test.ts`
 * holds every target to the same rules. This is what is particular to SQL.
 */

describe('What the SQL constructors write', () => {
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

  it('the parentheses of an operand, from how tightly it binds', () => {
    const [a, b, c] = [sql.num(7), sql.num(2), sql.num(3)];
    assert.strictEqual(sql.toText(sql.op(a, '%', sql.op(b, '*', c))), '7 % (2 * 3)');
    assert.strictEqual(sql.toText(sql.op(sql.op(a, '%', b), '*', c)), '7 % 2 * 3');
    assert.strictEqual(sql.toText(sql.op(a, '-', sql.op(b, '-', c))), '7 - (2 - 3)');
    // `a = b = c` does not parse in PostgreSQL.
    assert.strictEqual(sql.toText(sql.op(sql.op(a, '=', b), '=', c)), '(7 = 2) = 3');
    const or = sql.op(sql.keyword('TRUE'), 'OR', sql.keyword('FALSE'));
    assert.strictEqual(sql.toText(sql.isNull(or)), '(TRUE OR FALSE) IS NULL');
    assert.strictEqual(sql.toText(sql.isNotNull(or)), '(TRUE OR FALSE) IS NOT NULL');
    assert.strictEqual(sql.toText(sql.op(sql.isNull(a), '=', sql.keyword('TRUE'))), '(7 IS NULL) = TRUE');
    assert.strictEqual(sql.toText(sql.not(sql.op(a, '=', b))), 'NOT 7 = 2');
    assert.strictEqual(sql.toText(sql.cast(sql.op(a, '+', b), 'text')), '(7 + 2)::text');
  });
});
