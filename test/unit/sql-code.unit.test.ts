import { describe, it } from 'node:test';
import assert from 'node:assert';
import * as sql from '../../src/compilers/sql-code';
import { column, binding, jsonObject, num, pathArray, str, toText, typedConstant } from '../../src/compilers/sql-code';
import { variable, memberAccess, functionCall, literal, stringLiteral } from '../../src/ast';
import { compileToSQL } from '../../src/compilers/sql';
import { parse } from '../../src/parser';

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

describe('SQL does not order two fields it read as text', () => {
  // A field of the input whose type nothing says is read as text. Two of them
  // ordered are ordered as text: with id 10 and price 9.5, `_.id < _.price` was
  // true, without an error. One of them against a number is PostgreSQL's own
  // refusal already; two of them is a wrong answer, so it does not compile.
  const refused = /fields whose type is not known/;

  it('refuses an ordering, a minimum, a maximum and a sort of two such fields', () => {
    for (const source of [
      '_.id < _.price', '_.id > _.price', '_.id <= _.price', '_.id >= _.price',
      'min(_.id, _.price)', 'max(_.id, _.price)',
      'min([_.id, _.price])', 'max([_.id, _.price])', 'sort([_.id, _.price])',
      '(_.id) < (_.price)',
    ]) {
      assert.throws(() => compileToSQL(parse(source)), refused, source);
    }
  });

  it('compiles them once a side says what it is', () => {
    for (const source of [
      'Int(_.id) < Float(_.price)', '_.id < 5', 'Int(_.id) < _.price', 'min(Int(_.id), Int(_.price))',
      'sort([Int(_.id), Int(_.price)])', 'price < budget', '_.name == _.other', '[_.id, _.price]',
    ]) {
      assert.doesNotThrow(() => compileToSQL(parse(source)), source);
    }
  });
});

describe('SQL names are the ones PostgreSQL reads (0276)', () => {
  const compile = (source: string) => compileToSQL(parse(source));

  it('a free name is not a column PostgreSQL adds to every table', () => {
    for (const name of ['ctid', 'xmin', 'xmax', 'cmin', 'cmax', 'tableoid', 'CTID', 'Xmin']) {
      assert.throws(() => column(name, 'variable name'), /system column/, name);
    }
    assert.strictEqual(toText(column('price', 'variable name')), '"price"');
  });

  it('a name PostgreSQL would cut is refused, not cut', () => {
    const long = 'x'.repeat(70);
    assert.throws(() => column(long, 'variable name'), /63/);
    assert.throws(() => binding(long, 'variable name'), /63/);
    assert.throws(() => compile(`let ${long}a = 1, ${long}b = 2 in ${long}a`), /63/);
    // `v_` and 61 letters are 63 bytes: the longest name that is kept whole.
    assert.doesNotThrow(() => binding('x'.repeat(61), 'variable name'));
    assert.throws(() => binding('x'.repeat(62), 'variable name'), /63/);
    assert.doesNotThrow(() => column('x'.repeat(63), 'variable name'));
    assert.throws(() => column('x'.repeat(64), 'variable name'), /63/);
  });
});
