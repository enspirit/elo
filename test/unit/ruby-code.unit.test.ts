import { describe, it } from 'node:test';
import assert from 'node:assert';
import * as rb from '../../src/compilers/ruby-code';
import { helperCall, method, name, num, str, symbol, toText } from '../../src/compilers/ruby-code';

/**
 * What is particular to the Ruby constructors. `code-contract.unit.test.ts`
 * holds every target to the common rules.
 */
describe('What the Ruby constructors write', () => {
  it('a string that does not interpolate', () => {
    assert.strictEqual(toText(str('#{1}')), '"\\#{1}"');
    assert.strictEqual(toText(str('#@x #@@y #$z')), '"\\#@x \\#@@y \\#$z"');
    assert.strictEqual(toText(str('a"b\\')), '"a\\"b\\\\"');
    assert.strictEqual(toText(rb.globalCall('Date.parse', str('2020-01-01#{exit}'))), 'Date.parse("2020-01-01\\#{exit}")');
  });

  it('a name only when it is one, and a method only when it is listed', () => {
    assert.strictEqual(toText(name('exit', 'test')), 'v_exit');
    assert.throws(() => symbol('a b', 'test'));
    assert.throws(() => method(num(1), 'send' as never, symbol('exit', 'test')), /not a method/);
    assert.throws(() => method(num(1), 'instance_eval' as never), /not a method/);
    assert.throws(() => method(num(1), 'constantize' as never), /not a method/);
    assert.throws(() => helperCall('system', str('id')), /not a helper/);
    assert.throws(() => helperCall('eval', str('1')), /not a helper/);
    assert.throws(() => rb.global('Kernel' as never), /not a constant/);
    assert.throws(() => rb.globalCall('File.read' as never, str('/etc/passwd')), /not a function/);
  });

  it('a guard only of the two kinds', () => {
    assert.throws(() => rb.guardBlock(`x'); exit; ('` as never, [], num(1)), /not a kind of guard/);
  });

  it('a separator as a string, which does not interpolate and nothing can close', () => {
    // Between slashes, `#{…}` ran as Ruby unless something upstream had escaped
    // it, and `\\/` closed the literal.
    const text = toText(rb.matchFields(['#{exit} \\/ ; exit; /a', ''], ['x'], str('s')));
    assert.ok(text.includes('k_extract(s, ["\\#{exit} \\\\/ ; exit; /a", ""])'), text);
    assert.ok(!/\.match\(/.test(text), text);
  });

  it('a block only through the check that it is a function', () => {
    // `&:sym` calls the method of that name: a path passed as a function was
    // a method call on the host's objects.
    assert.strictEqual(toText(rb.methodWithBlock(name('xs', 'test'), 'map', rb.pathArray(['upcase']))), 'v_xs.map(&k_proc([:upcase]))');
  });

  it('the parentheses of an operand, from how tightly it binds', () => {
    const [a, b, c] = [rb.num(7), rb.num(2), rb.num(3)];
    assert.strictEqual(rb.toText(rb.op(a, '%', rb.op(b, '*', c))), '7 % (2 * 3)');
    assert.strictEqual(rb.toText(rb.op(rb.op(a, '%', b), '*', c)), '7 % 2 * 3');
    assert.strictEqual(rb.toText(rb.op(a, '-', rb.op(b, '-', c))), '7 - (2 - 3)');
    // `a == b == c` does not parse in Ruby.
    assert.strictEqual(rb.toText(rb.op(rb.op(a, '==', b), '==', c)), '(7 == 2) == 3');
    const or = rb.op(rb.keyword('true'), '||', rb.keyword('false'));
    assert.strictEqual(rb.toText(rb.method(or, 'nil?')), '(true || false).nil?');
    // A method binds tighter than `!`, and a negative number is one token.
    assert.strictEqual(rb.toText(rb.method(rb.not(a), 'nil?')), '(!7).nil?');
    assert.strictEqual(rb.toText(rb.method(rb.num(-7), 'abs')), '-7.abs');
    assert.strictEqual(rb.toText(rb.not(rb.op(a, '==', b))), '!(7 == 2)');
  });
});
