import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert';
import { compileToJavaScript, compileToRuby, compileToPython, compileToSQL } from '../../src/index';
import { parse } from '../../src/parser';

/**
 * The compiler boundary refuses an AST that is not an Elo AST, before any
 * emitter reads it.
 *
 * A programmatic AST can carry any value where the parser would put a string.
 * A value that is not plain data (here, an object with methods) must be refused
 * by the boundary with an `Invalid` error, and must never be called: the
 * refusal happens before the emitters run.
 */
describe('Compiler boundary - an AST that is not Elo is refused before emission', () => {
  const FLAG = '__elo_boundary_probe__';

  function callable(): unknown {
    const probe = () => { (globalThis as Record<string, unknown>)[FLAG] = true; return 'x'; };
    return { includes: probe, toString: probe, valueOf: probe, toJSON: probe };
  }

  /** Replaces the value of every node of `kind` that holds `field` with `value`. */
  function poison(src: string, kind: string, field: string, value: unknown): unknown {
    const ast = parse(src) as unknown as Record<string, unknown>;
    let found = 0;
    const stack: unknown[] = [ast];
    while (stack.length > 0) {
      const node = stack.pop();
      if (node === null || typeof node !== 'object') continue;
      const record = node as Record<string, unknown>;
      if (record.type === kind && field in record) { record[field] = value; found++; }
      for (const child of Object.values(record)) stack.push(child);
    }
    assert.ok(found > 0, `test setup: no ${kind}.${field} to poison`);
    return ast;
  }

  afterEach(() => { delete (globalThis as Record<string, unknown>)[FLAG]; });

  const targets = [
    ['JavaScript', compileToJavaScript],
    ['Ruby', compileToRuby],
    ['Python', compileToPython],
    ['SQL', compileToSQL],
  ] as const;

  for (const [target, compile] of targets) {
    it(`${target}: a callable string literal is refused, and not called`, () => {
      const ast = poison(`'hello'`, 'string', 'value', callable());
      assert.throws(() => compile(ast as never), /Invalid/);
      assert.strictEqual((globalThis as Record<string, unknown>)[FLAG], undefined, 'the value was called');
    });
  }

  it('JavaScript: a callable guard label is refused, and not called', () => {
    const relabelled = parse('guard p: 1 > 0 in 1') as unknown as { constraints: { label?: unknown }[] };
    relabelled.constraints[0].label = callable();
    assert.throws(() => compileToJavaScript(relabelled as never), /Invalid/);
    assert.strictEqual((globalThis as Record<string, unknown>)[FLAG], undefined, 'the label was called');
  });

  it('still compiles a well-formed program on every target', () => {
    for (const [, compile] of targets) {
      assert.doesNotThrow(() => compile(parse("let x = 'a' in x") as never));
    }
  });
});
