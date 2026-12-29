import { LARGE } from '../support/large';
import { describe, it } from 'node:test';
import assert from 'node:assert';
import { parse } from '../../src/parser';
import { compileToSQL } from '../../src/compilers/sql';
import { loadProgram } from '../../src/modules';
import { Work, spend, spent } from '../../src/work';
import { compileToJavaScript } from '../../src/compilers/javascript';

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
      const ast = parse(source, { limits: LARGE });
      compileToSQL(ast, { limits: LARGE });
      const started = performance.now();
      compileToSQL(ast, { limits: LARGE });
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

/**
 * The work inside a node. A visit may join the members of a union, compare
 * the fields of two records or write a type as text, and each of the shapes
 * below made one visit cost as much as the program is wide, once per use:
 * a few thousand characters took seconds, with every node visited once. Such
 * a loop spends a step per item, and the steps are held to the nodes as the
 * visits are (second complexity analysis of PR 41).
 */
describe('The work inside a node is counted, and stays in proportion', () => {
  const many = (n: number, f: (i: number) => string, sep = ', ') => Array.from({ length: n }, (_, i) => f(i)).join(sep);
  const union = (n: number, f: (i: number) => string) => many(n, f, '|');
  const wide = `let U = ${union(250, i => `{a${i}: Int}`)}, T = ${union(250, i => `{x:? U, b${i}: Int}`)}`;

  /** A program of `uses` uses of what it declares once. */
  const USES: Record<string, (uses: number) => string> = {
    'a field read on a wide union of records':
      uses => `${wide}, o = T(_) in [${many(uses, () => 'o.x')}]`,
    'the same, on a union made again at each use':
      uses => `${wide}, o = T(_), p = T(_) in [${many(uses, () => '(if _ then o else p).x')}]`,
    'records of functions through a chain of if':
      uses => `let g = fn( x ~> x ), o = {${many(1500, i => `f${i}: g`)}}, s0 = {${many(1500, i => `f${i}: g`)}}, ${many(uses, i => `s${i + 1} = if _ then o else s${i}`)} in 1`,
    'a large type described at each use':
      uses => `let T = {${many(1000, i => `f${i}: Int`)}}, o = T(_) in [${many(uses, () => 'if [o] then 1 else 1')}]`,
  };

  const stepsOf = (source: string): number => {
    // The wide unions are wider and larger than a type may be by default, on purpose.
    const limits = { maxTypeSize: 1_000_000, maxUnionMembers: 1_000, maxInferredUnionMembers: 1_000 };
    const ast = parse(source, { limits });
    const before = spent();
    assert.doesNotThrow(() => compileToJavaScript(ast, { limits }));
    return spent() - before;
  };

  for (const [name, shape] of Object.entries(USES)) {
    it(`${name}: a use costs what it is, not what it uses`, () => {
      // What is declared costs its width once, whatever the uses: two unions of
      // 250 members, one in the other, are that many steps to define.
      const perUse = (stepsOf(shape(500)) - stepsOf(shape(1))) / 499;
      assert.ok(perUse < 100, `${Math.round(perUse)} steps per use`);
    });
  }

  it('a type one module wrote out is not copied by the module that imports it', () => {
    const doubled = many(12, i => `T${i + 1} = {a: T${i}, b: T${i}}`, '\n');
    const files: Record<string, string> = {
      m1: `T0 = Int\n${doubled}\n${many(200, i => `U${i} = T12`, '\n')}`,
      m2: `import { ${many(200, i => `U${i}`)} } from 'm1'\nV = Int`,
    };
    const before = spent();
    loadProgram(`import { V } from 'm2'\n1`, { loader: id => ({ id, source: files[id] }) });
    const steps = spent() - before;
    assert.ok(steps < 20_000, `${steps} types copied`);
  });

  it('steps past a multiple of the nodes are refused, as visits are', () => {
    const work = new Work('a stage');
    const node = {};
    work.visit(node);
    spend(1_000_000);
    work.visit(node);
    spend(200_000);
    assert.throws(() => work.visit(node), /too much work to compile: a stage took \d+ steps.*maxWorkPerNode/s);
  });

  it('a stage is not charged for the steps of the one before it', () => {
    spend(10_000_000);
    const work = new Work('a stage');
    assert.doesNotThrow(() => work.visit({}));
  });
});
