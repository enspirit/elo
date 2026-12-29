import { describe, it } from 'node:test';
import assert from 'node:assert';
import * as code from '../../src/compilers/js-code';
import { helperCall, method, name, num, object, pathArray, property, str, toText } from '../../src/compilers/js-code';
import { variable, memberAccess, functionCall, literal, stringLiteral } from '../../src/ast';
import { compileToJavaScript } from '../../src/compilers/javascript';
import { checkEmittedJavaScript } from '../support/emitted-js-grammar';
import { JS_HELPERS } from '../../src/runtime';

/**
 * The JavaScript compiler cannot write JavaScript that `js-code.ts` has no
 * constructor for. TypeScript checks that when Elo is built, and
 * `code-contract.unit.test.ts` holds every target to the same rules. This is
 * what is particular to JavaScript.
 */

/** `text` with its string literals emptied: what is left is code. */
const codeOf = (text: string) =>
  text.replace(/"(?:[^"\\]|\\.)*"/g, '""').replace(/'(?:[^'\\]|\\.)*'/g, "''");

describe('What the JavaScript constructors write', () => {
  it('writes a name only when it is one, and never a member by a computed key', () => {
    assert.strictEqual(toText(name('constructor', 'test')), 'v_constructor');
    assert.throws(() => name('a.b', 'test'));
    assert.throws(() => property(num(1), 'constructor' as never), /not a property/);
    assert.throws(() => method(num(1), 'constructor' as never), /not a method/);
    assert.throws(() => helperCall('eval', num(1)), /not a helper/);
    assert.throws(() => helperCall('constructor', num(1)), /not a helper/);
    assert.throws(() => code.globalCall('Function' as never, str('return 1')), /not a global function/);
    assert.throws(() => code.element(num(1), '__proto__' as never));
    assert.throws(() => pathArray([`a"`]));
    assert.strictEqual(toText(object([['__proto__', num(1)]], 'test')), `({['__proto__']: 1})`);
  });

  it('writes a separator that no character in it can end, and that is still found', () => {
    const text = toText(code.matchFields(['a/b\u2028c\u2029d', ''], ['f'], str('a/b\u2028c\u2029d!')));
    assert.ok(!/\.match\(/.test(text), text);
    assert.deepStrictEqual(new Function(`${JS_HELPERS.kSearch}; ${JS_HELPERS.kExtract}; return ${text}`)(), { f: '!' });
  });

  it('writes a string that cannot close a script element or a line, wherever it is written', () => {
    // An emission may be inlined in a page by its host. JSON.stringify leaves
    // `</script>` and U+2028 as they are.
    const hostile = '</script><script>alert(1)</script>\u2028\u2029';
    const written = [
      toText(str(hostile)),
      toText(code.guardBlock('guard', [{ label: hostile, condition: num(1), message: hostile }], num(1))),
      toText(code.matchFields([hostile, ''], ['f'], num(1))),
      toText(code.object([['k', str(hostile)]], 'key')),
    ];
    for (const text of written) {
      assert.ok(!/[<\u2028\u2029]/.test(text), text);
    }
    assert.strictEqual(new Function(`return ${written[0]}`)(), hostile);
  });

  it('writes only what the grammar gate accepts', () => {
    // The gate is the independent reading of the same rule, by a parser.
    const emission = code.program([], code.conditional(code.keyword('true'), code.array([num(1)]), code.lastOf(code.array([]))), false);
    assert.deepStrictEqual(checkEmittedJavaScript(emission), []);
  });
});

describe('A hand-built AST gets the same JavaScript as a parsed one', () => {
  it('a hostile name, key or literal never reaches the output as code', () => {
    const hostile = `x"); process.exit(1); ("`;
    const attempts = [
      () => compileToJavaScript(variable(hostile)),
      () => compileToJavaScript(memberAccess(variable('_'), hostile)),
      () => compileToJavaScript(memberAccess(variable('_'), 'constructor')),
      () => compileToJavaScript(functionCall(hostile, [literal(1)])),
      () => compileToJavaScript(functionCall('upper', [stringLiteral(hostile)])),
    ];
    for (const attempt of attempts) {
      let text: string;
      try {
        text = attempt();
      } catch {
        continue;
      }
      assert.ok(!codeOf(text).includes('process'), text);
    }
  });

  it('a separator as a string, which nothing in it can close', () => {
    // A regex literal is closed by `/`, and `\\/` is an escaped backslash then
    // a bare slash: written between slashes, the rest of this pattern was code.
    // There is no pattern any more: the separators of a template are strings.
    const text = code.toText(code.matchFields(['\\/.source, globalThis.pwned = 1, /a', ''], ['x'], code.str('s')));
    assert.ok(text.includes('kExtract(s, ["\\\\/.source, globalThis.pwned = 1, /a", ""])'), text);
    assert.ok(!/\.match\(/.test(text), text);
  });

  it('the parentheses of an operand, from how tightly it binds', () => {
    const [a, b, c] = [code.num(7), code.num(2), code.num(3)];
    assert.strictEqual(code.toText(code.op(a, '/', code.op(b, '*', c))), '7 / (2 * 3)');
    assert.strictEqual(code.toText(code.op(code.op(a, '/', b), '*', c)), '7 / 2 * 3');
    assert.strictEqual(code.toText(code.op(a, '-', code.op(b, '-', c))), '7 - (2 - 3)');
    assert.strictEqual(code.toText(code.op(code.op(a, '+', b), '*', c)), '(7 + 2) * 3');
    // `a || b ?? c` does not parse in JavaScript.
    const or = code.op(code.keyword('true'), '||', code.keyword('false'));
    assert.strictEqual(code.toText(code.op(or, '??', a)), '(true || false) ?? 7');
    assert.strictEqual(code.toText(code.op(a, '??', or)), '7 ?? (true || false)');
    assert.strictEqual(code.toText(code.not(code.op(a, '===', b))), '!(7 === 2)');
    assert.strictEqual(code.toText(code.sign('-', code.num(-1))), '-(-1)');
    assert.strictEqual(code.toText(code.method(code.op(code.str('a'), '+', code.str('b')), 'toUpperCase')), '("a" + "b").toUpperCase()');
  });
});
