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

  it('a pattern as a string like any other', () => {
    const text = toText(py.matchFields(`a'b"c\\d\n`, ['x'], str('s')));
    assert.ok(text.includes(`re.search("a'b\\"c\\\\d\\n", s)`), text);
    assert.throws(() => py.matchFields('a', ['x": 1, "y'], str('s')));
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
});
