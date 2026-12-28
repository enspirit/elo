import { describe, it } from 'node:test';
import assert from 'node:assert';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parse } from '../../src/parser';
import { typecheckWithAnnotations } from '../../src/typecheck';
import { MAX_OUTPUT_LENGTH } from '../../src/compilers/_emit';
import { compileToJavaScript } from '../../src/compilers/javascript';
import { compileToRuby } from '../../src/compilers/ruby';
import { compileToPython } from '../../src/compilers/python';
import { compileToSQL } from '../../src/compilers/sql';
import { NameScope, Scope } from '../../src/scope';

/**
 * Compiling costs what the program is long.
 *
 * `hostile-shapes.unit.test.ts` widens or deepens one construct at a time. The
 * reports that kept coming were products of two: N things declared, then N
 * places that open a scope, or read a field, where each place copied or scanned
 * all N. So this multiplies them: every way to declare many names or fields,
 * against every way to use them.
 */
const N = 6_000;
/** Linear work is well under a second here. The quadratic it replaced took over ten. */
const BUDGET_MS = 5_000;

const times = (n: number, item: (i: number) => string) => Array.from({ length: n }, (_, i) => item(i)).join(', ');

const DECLARATIONS: Record<string, (n: number) => string> = {
  'let bindings': n => `let ${times(n, i => `a${i} = 1`)}, o = _`,
  'let chain': n => `let a0 = 1, ${times(n, i => `a${i + 1} = a${i}`)}, o = _`,
  'an object literal': n => `let o = {${times(n, i => `f${i}: 1`)}}`,
};

/** What SQL has no way to express. */
const DECLARATIONS_WITHOUT_SQL: Record<string, (n: number) => string> = {
  'let lambdas': n => `let ${times(n, i => `f${i} = fn( x ~> x )`)}, o = _`,
  'type definitions': n => `let ${times(n, i => `T${i} = Int`)}, o = _`,
  'a schema': n => `let T = {${times(n, i => `f${i}:? Int`)}}, o = _ |> T`,
  'nullable schemas': n => `let T0 = {${times(n, i => `f${i}: Int`)}}, ${times(n, i => `T${i + 1} = T0 | Null`)}, o = _ |> T0`,
  'nested unions': n => `let T0 = Int | String, ${times(n, i => `T${i + 1} = T${i} | Null`)}, o = (_ |> T${n}) | 0`,
};

const USES = ['o', '(let x = 1 in x)', 'if isNotNull(_.a) then 1 else 2'];
const FIELD_USES = (i: number) => `o.f${i}`;
const USES_WITHOUT_SQL = [
  'fn( x ~> x )', '(guard isNotNull(_.a) in 1)', '(let U = Int in 1)',
  '(let U = Int(i | i > 0) in 1)', 'map([o], fn( x ~> x ))',
];

function within(budget: number, what: string, run: () => unknown): void {
  const started = Date.now();
  run();
  const elapsed = Date.now() - started;
  assert.ok(elapsed < budget,
    `${what} took ${elapsed}ms, over ${budget}ms. Something costs the size of what is declared each time it is used.`);
}

describe('Compiling many declarations and many uses costs their sum, not their product', () => {
  const programs: Array<[string, string, boolean]> = [];
  for (const [sql, declarations] of [[true, DECLARATIONS], [false, DECLARATIONS_WITHOUT_SQL]] as const) {
    for (const [name, declare] of Object.entries(declarations)) {
      const uses = sql ? USES : [...USES, ...USES_WITHOUT_SQL];
      const reads = name === 'nested unions' ? [] : [FIELD_USES];
      const perUse = Math.ceil(N / (uses.length + reads.length));
      const list = [
        ...uses.map(use => times(perUse, () => use)),
        ...reads.map(read => times(perUse, read)),
      ].join(', ');
      // SQL holds no list of mixed types, so there each use sits in an object.
      programs.push([name, `${declare(N)} in first([${list}])`, false]);
      if (sql) {
        const values = list.split(/, (?=[(io])/).map((use, i) => `v${i}: ${use}`).join(', ');
        programs.push([name, `${declare(N)} in {${values}}`, true]);
      }
    }
  }

  for (const [name, source, sql] of programs) {
    it(`${name}, ${sql ? 'SQL' : 'JavaScript'}`, () => {
      const ast = parse(source);
      within(BUDGET_MS, name, () => (sql ? compileToSQL : compileToJavaScript)(ast));
    });
  }

  it('many let bindings do not overflow the stack on any target', () => {
    const ast = parse(`let ${times(20_000, i => `a${i} = 1`)} in a0`);
    for (const compile of [compileToJavaScript, compileToRuby, compileToPython, compileToSQL]) compile(ast);
  });

  it('a template of many fields', () => {
    const source = `extract('a', '${Array.from({ length: 40_000 }, (_, i) => `{{f${i}}}`).join('-')}')`;
    within(BUDGET_MS, 'extract', () => compileToPython(parse(source)));
  });

  it('many reads of undeclared fields', () => {
    const source = `let T = {${times(N, i => `f${i}: Int`)}}, o = _ |> T in [${times(N, i => `o.g${i}`)}]`;
    within(BUDGET_MS, 'unknown fields', () => typecheckWithAnnotations(parse(source)));
  });
});

describe('Emitted text is bounded before it is built', () => {
  // `substring` writes its start twice in JavaScript, and `%` its right operand
  // three times in SQL, so nesting them multiplies the text.
  const nested = (depth: number, wrap: (inner: string) => string) => {
    let source = '1';
    for (let i = 0; i < depth; i++) source = wrap(source);
    return source;
  };

  it('a wide list of large elements is refused at the limit, not after joining', () => {
    const element = nested(17, inner => `length(substring('a', ${inner}, 1))`);
    const source = `[${times(400, () => element)}]`;
    const before = process.memoryUsage().rss;
    assert.throws(() => compileToJavaScript(parse(source)), /longer than/);
    const grown = process.memoryUsage().rss - before;
    assert.ok(grown < 40 * MAX_OUTPUT_LENGTH, `memory grew by ${Math.round(grown / 1e6)} MB`);
  });

  it('an operand written several times is walked once', () => {
    const source = nested(60, inner => `(_ % ${inner})`);
    within(BUDGET_MS, 'nested %', () => assert.throws(() => compileToSQL(parse(source)), /longer than/));
  });
});

describe('Scope', () => {
  it('shadows without touching the parent', () => {
    const outer = new Scope<number>().set('x', 1).set('y', 2);
    const inner = new Scope(outer).set('x', 3);
    assert.deepStrictEqual([inner.get('x'), inner.get('y'), outer.get('x')], [3, 2, 1]);
    assert.ok(!outer.has('z') && !inner.has('z') && inner.get('z') === undefined);
  });

  it('answers a name bound to undefined from the scope that binds it', () => {
    const outer = new Scope<number | undefined>().set('x', 1);
    assert.strictEqual(new Scope<number | undefined>(outer).set('x', undefined).get('x'), undefined);
  });

  it('reads through a parent that is a plain Map or Set', () => {
    assert.strictEqual(new Scope(new Map([['x', 1]])).get('x'), 1);
    assert.ok(new NameScope(new Set(['x']), ['y']).has('x'));
  });

  it('is the only way an environment is extended in src/', () => {
    const root = resolve(__dirname, '../../../src');
    const files = (dir: string): string[] => readdirSync(dir).flatMap(name => {
      const path = join(dir, name);
      return statSync(path).isDirectory() ? files(path) : path.endsWith('.ts') ? [path] : [];
    });
    const copies = /new Map\((env|types|scope|newEnv)\)|new Set\(\[\.\.\.\w+, /;
    for (const path of files(root)) {
      const code = readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
      assert.doesNotMatch(code, copies, `${path} copies an enclosing scope; use Scope (src/scope.ts)`);
    }
  });
});
