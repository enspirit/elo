import { LARGE } from '../support/large';
import { describe, it } from 'node:test';
import assert from 'node:assert';
import { parse } from '../../src/parser';
import { compileToSQL } from '../../src/compilers/sql';
import { loadProgram } from '../../src/modules';
import { Work } from '../../src/work';

/**
 * Shapes that only a combination of constructs makes: each walked a node twice
 * per level, so thirty levels never ended.
 */
describe('A node is walked once, whatever stands around it', () => {
  const nest = (wrap: (inner: string) => string, seed: string) => {
    let source = seed;
    for (let level = 0; level < 16; level++) source = wrap(source);
    return source;
  };
  const SHAPES: Record<string, string> = {
    'a field read off a let': nest(inner => `(let v = 1 in {a: ${inner}}).a`, '1'),
    'an alternative that fails': nest(inner => `(c | fail(${inner}))`, "'m'"),
    'a condition that fails': nest(inner => `(if _.c == 'x' then 'a' else fail(${inner}))`, "'m'"),
  };
  for (const [name, source] of Object.entries(SHAPES)) {
    it(name, () => {
      const ast = parse(source);
      compileToSQL(ast);
      const started = performance.now();
      compileToSQL(ast);
      const took = performance.now() - started;
      assert.ok(took < 100, `${Math.round(took)}ms`);
    });
  }

  it('what is written before `| fail` is written once', () => {
    // It was written twice, so the SQL doubled per level: 297 characters of
    // source gave 1.9 MB.
    const source = nest(inner => `(${inner} | fail('m'))`, 'c');
    const emitted = compileToSQL(parse(source));
    assert.ok(emitted.length < 20 * source.length, `${emitted.length} characters of SQL for ${source.length}`);
  });

  const chain = (definitions: number) => {
    const lines = ['T0 = {a: Int}'];
    for (let i = 0; i < definitions; i++) lines.push(`T${i + 1} = {a: T${i}, b: T${i}}`);
    return { import: `import { T${definitions} } from 'm'\n1`, loader: () => ({ id: 'm', source: `${lines.join('\n')}\n` }) };
  };

  it('an imported type that names an earlier one twice is expanded once per name', () => {
    const program = chain(8);
    assert.doesNotThrow(() => loadProgram(program.import, { loader: program.loader }));
  });

  it('and is refused, at once, when written out it is a tree of a million', () => {
    const program = chain(30);
    const started = performance.now();
    assert.throws(() => loadProgram(program.import, { loader: program.loader }), /is more than 10000 types/);
    const took = performance.now() - started;
    assert.ok(took < 100, `${Math.round(took)}ms`);
  });

  it('a stage that reads its nodes too often is refused, whatever the shape', () => {
    const work = new Work('a stage');
    const nodes = Array.from({ length: 100 }, () => ({}));
    // Each node a few times: what the emitters do.
    for (let pass = 0; pass < 3; pass++) for (const node of nodes) work.visit(node);
    // One node once per level of something around it: what every slow compile did.
    assert.throws(() => {
      for (let visit = 0; visit < 1_000_000; visit++) work.visit(nodes[0]);
    }, /too much work to compile: a stage read its 100 parts/);
  });

  it('a large program is not refused for its size', () => {
    const source = `[${Array.from({ length: 20000 }, (_, i) => `${i} + 1`).join(', ')}]`;
    assert.doesNotThrow(() => compileToSQL(parse(source, { limits: LARGE }), { limits: LARGE }));
  });
});
