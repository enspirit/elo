import { describe, it } from 'node:test';
import assert from 'node:assert';
import { parse, parseTypeExpr } from '../../src/parser';
import { typecheckWithAnnotations } from '../../src/typecheck';
import { compileToJavaScript } from '../../src/compilers/javascript';
import { compileToRuby } from '../../src/compilers/ruby';
import { compileToPython } from '../../src/compilers/python';

/**
 * A type chooses the implementation of a call. It does not prove the value.
 *
 * The walk writes the typed implementation on an operand as it is only when
 * the kind of that operand is known from how it was built: a literal, the
 * answer of one of Elo's functions, a name bound to one. Anything else that
 * has a type — a field, an application, the input under a declared type, a
 * parameter the checker typed — is held to that type when it runs.
 *
 * `test-matrix.sh` holds the property on every function and every kind of
 * value. These pin where the line is drawn.
 */
const TARGETS = {
  javascript: { compile: compileToJavaScript, check: 'kArg' },
  ruby: { compile: compileToRuby, check: 'k_arg' },
  python: { compile: compileToPython, check: 'kArg' },
} as const;

/** The expression of a compiled program, without the helpers in front of it. */
function body(code: string): string {
  return code.slice(Math.max(code.lastIndexOf('; return '), code.lastIndexOf(' end; '), 0));
}

for (const [target, { compile, check }] of Object.entries(TARGETS)) {
  const plain = (source: string) => body(compile(parse(source)));
  const optimized = (source: string, inputType: string) => {
    const ast = parse(source);
    const { types, diagnostics } = typecheckWithAnnotations(ast, { inputType: parseTypeExpr(inputType) });
    assert.deepStrictEqual(diagnostics, []);
    return body(compile(ast, { types }));
  };
  const checks = (code: string) => code.split(`${check}(`).length - 1;

  describe(`${target}: an operand is proven by how it is built`, () => {
    it('a literal, the answer of a function and a name bound to one are', () => {
      assert.strictEqual(checks(plain('2 * 4')), 0);
      assert.strictEqual(checks(plain("length('ab') * 4")), 0);
      assert.strictEqual(checks(plain('let x = 2 in x * 4')), 0);
      assert.strictEqual(checks(plain("let x = 2, y = x + 1 in y * length('ab')")), 0);
      assert.strictEqual(checks(plain('(if true then 1 else 2) * 4')), 0);
    });

    it('a field is not, whatever the record says of it', () => {
      assert.strictEqual(checks(plain('{a: 1}.a * 4')), 1);
      assert.strictEqual(checks(plain('let o = {a: 1} in o.a * 4')), 1);
      assert.strictEqual(checks(plain('let T = {a: Int} in ({a: 1} |> T).a * 4')), 1);
    });

    it('a name bound to an unproven value is not, at each of its uses', () => {
      assert.strictEqual(checks(plain('let o = {a: 1}, v = o.a in v * v')), 2);
      assert.strictEqual(checks(plain('(if true then {a: 1}.a else 2) * 4')), 1);
    });

    it('the innermost binding of a name decides', () => {
      // The outer `x` is proven and the inner one is a field.
      assert.strictEqual(checks(plain('let x = 1 in let x = {a: 1}.a in x * 4')), 1);
      // And the other way round.
      assert.strictEqual(checks(plain('let x = {a: 1}.a in let x = 1 in x * 4')), 0);
    });

    it('the input under a declared type is not', () => {
      assert.strictEqual(checks(optimized('_.a * _.b', '{a: Int, b: Int}')), 2);
      assert.strictEqual(checks(optimized('upper(_.s)', '{s: String}')), 1);
    });

    it('a parameter the checker typed is not, even under the name of a proven binding', () => {
      const code = optimized('let x = 1 in map(_.xs, fn( x ~> x * 2 ))', '{xs: [Int]}');
      // The product is the bare operator on JavaScript and a helper where a whole number has no end.
      assert.match(code, new RegExp(`${check}\\(v_x(__2)?, 'Int'\\)( \\* 2|, 2\\))`));
    });
  });
}
