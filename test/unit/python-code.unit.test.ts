import { describe, it } from 'node:test';
import assert from 'node:assert';
import * as py from '../../src/compilers/python-code';
import { call, helperCall, method, num, property, str, toText } from '../../src/compilers/python-code';

/**
 * What is particular to the Python constructors. `code-contract.unit.test.ts`
 * holds every target to the common rules.
 */
describe('What the Python constructors write', () => {
  it('a string that stays one', () => {
    assert.strictEqual(toText(str(`a"b\\`)), '"a\\"b\\\\"');
    assert.strictEqual(toText(str('line\nbreak')), '"line\\nbreak"');
    assert.strictEqual(toText(str('{0.__class__}')), '"{0.__class__}"');
  });

  it('a separator as a string like any other', () => {
    const text = toText(py.matchFields([`a'b"c\\d\n`, ''], ['x'], str('s')));
    assert.ok(text.includes(`kExtract("s", ["a'b\\"c\\\\d\\n", ""])`), text);
    assert.throws(() => py.matchFields(['a', ''], ['x": 1, "y'], str('s')));
  });

  it('a function, a method or an attribute only when it is listed', () => {
    assert.strictEqual(toText(call('len', str('a'))), 'len("a")');
    for (const refused of ['eval', 'exec', 'getattr', '__import__', 'open', 'compile', 'globals']) {
      assert.throws(() => call(refused as never, str('1')), /not a function/, refused);
    }
    assert.throws(() => method(num(1), '__reduce__' as never), /not a method/);
    assert.throws(() => method(num(1), 'format' as never), /not a method/);
    assert.throws(() => property(num(1), '__class__' as never), /not a property/);
    assert.throws(() => property(num(1), '__globals__' as never), /not a property/);
    assert.throws(() => helperCall('eval', str('1')), /not a helper/);
    assert.throws(() => helperCall('_import_os', str('1')), /not a helper/);
    assert.throws(() => py.helper('__builtins__'), /not a helper/);
  });

  it('a key of a record only when it is an identifier', () => {
    assert.throws(() => py.identifierString('a" + x + "', 'test'));
    assert.strictEqual(toText(py.dict([['a"b', num(1)]])), '{"a\\"b": 1}');
  });

  it('a guard only of the two kinds', () => {
    assert.throws(() => py.guardBlock(`x"); exit(); ("` as never, [], num(1)), /not a kind of guard/);
  });

  it('the parentheses of an operand, from how tightly it binds', () => {
    const [a, b, c] = [num(7), num(2), num(3)];
    assert.strictEqual(toText(py.op(a, '%', py.op(b, '*', c))), '7 % (2 * 3)');
    assert.strictEqual(toText(py.op(py.op(a, '%', b), '*', c)), '7 % 2 * 3');
    assert.strictEqual(toText(py.op(a, '-', py.op(b, '-', c))), '7 - (2 - 3)');
    assert.strictEqual(toText(py.op(py.op(a, '+', b), '*', c)), '(7 + 2) * 3');
    // A comparison chains in Python: `a < b < c` is not `(a < b) < c`.
    assert.strictEqual(toText(py.op(py.op(a, '<', b), '<', c)), '(7 < 2) < 3');
    const or = py.op(py.keyword('True'), 'or', py.keyword('False'));
    assert.strictEqual(toText(py.isNone(or)), '((True or False) is None)');
    assert.strictEqual(toText(py.isNotNone(or)), '((True or False) is not None)');
    assert.strictEqual(toText(py.op(py.not(py.keyword('False')), '==', py.keyword('True'))), '(not False) == True');
    assert.strictEqual(toText(py.negative(py.op(a, '+', b))), '-(7 + 2)');
    assert.strictEqual(toText(method(py.op(str('a'), '+', str('b')), 'upper')), '("a" + "b").upper()');
  });
});
