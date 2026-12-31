import { LARGE } from '../support/large';
import { GIVEN } from '../../src/functions';
import { describe, it } from 'node:test';
import assert from 'node:assert';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parse } from '../../src/parser';
import { typecheckWithAnnotations } from '../../src/typecheck';
import { compileToJavaScript } from '../../src/compilers/javascript';
import { compileToRuby } from '../../src/compilers/ruby';
import { compileToPython } from '../../src/compilers/python';
import { compileToSQL } from '../../src/compilers/sql';
import { eloTypeDefs } from '../../src/typedefs';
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

/** These programs are far larger than a compile accepts by default: that is what they measure. */
const LIMITS = { limits: LARGE };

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
      const ast = parse(source, LIMITS);
      within(BUDGET_MS, name, () => (sql ? compileToSQL : compileToJavaScript)(ast, LIMITS));
    });
  }

  it('many let bindings do not overflow the stack on any target', () => {
    const ast = parse(`let ${times(20_000, i => `a${i} = 1`)} in a0`, LIMITS);
    for (const compile of [compileToJavaScript, compileToRuby, compileToPython, compileToSQL]) compile(ast, LIMITS);
  });

  it('a template of many fields', () => {
    const source = `extract('a', '${Array.from({ length: 40_000 }, (_, i) => `{{f${i}}}`).join('-')}')`;
    within(BUDGET_MS, 'extract', () => compileToPython(parse(source, LIMITS), LIMITS));
  });

  it('many reads of undeclared fields', () => {
    const source = `let T = {${times(N, i => `f${i}: Int`)}}, o = _ |> T in [${times(N, i => `o.g${i}`)}]`;
    within(BUDGET_MS, 'unknown fields', () => typecheckWithAnnotations(parse(source, LIMITS), LIMITS));
  });
});

/**
 * The audit of 2026-12-31: programs under every default limit that held the
 * compiler for five seconds to two minutes (task 0329).
 */
describe('A program within the default limits does not hold the compiler', () => {
  const field = (i: number) => (10_000 + i).toString(36);
  const strictly = { inputType: 'Any' };

  it('many wide records made by merge', () => {
    const source = `let o = {${times(3_000, i => `k${field(i)}:1`)}}, f = fn(x ~> 1) in ` +
      `[${times(3_000, i => `f(merge(o,{z${field(i)}:1}))`)}]`;
    const ast = parse(source);
    within(BUDGET_MS, 'merge', () => assert.doesNotThrow(() => compileToJavaScript(ast, strictly)));
  });

  it('many wide records made by patch', () => {
    const source = `let o = {${times(3_000, i => `k${field(i)}:1`)}}, f = fn(x ~> 1) in ` +
      `[${times(2_500, i => `f(patch(o,.z${field(i)},1))`)}]`;
    const ast = parse(source);
    within(BUDGET_MS, 'patch', () => assert.doesNotThrow(() => compileToJavaScript(ast, strictly)));
  });

  it('one mistake with a long name, in a function called with many types', () => {
    const source = `let f = fn(p ~> p.p${'x'.repeat(16_500)}) in [${times(3_000, i => `f([{a${field(i)}:1}])`)}]`;
    const ast = parse(source, { locations: true });
    within(BUDGET_MS, 'mistakes', () => assert.throws(() => compileToJavaScript(ast, strictly)));
  });

  // The four below are larger than a compile accepts, to be well over the budget when quadratic.
  it('names bound again, and read past all of them', () => {
    const names = times(4_000, i => `b${i} = 1`);
    const source = `let a = 1, ${names} in ${`let ${names} in `.repeat(7)}[${times(30_000, () => 'a')}]`;
    within(BUDGET_MS, 'names bound again', () => compileToJavaScript(parse(source, LIMITS), LIMITS));
  });

  it('many names, and the first one read', () => {
    const source = `let a = 1, ${times(30_000, i => `b${i} = 1`)} in [${times(30_000, () => 'a')}]`;
    within(BUDGET_MS, 'the first of many names', () => compileToJavaScript(parse(source, LIMITS), LIMITS));
  });

  for (const [name, open] of [['guards', 'guard _ in ['], ['guards and conditions', 'guard _ in if _ then 0 else [']] as const) {
    it(`a list inside many ${name} is read once`, () => {
      const list = times(20_000, () => '1');
      const source = (depth: number) => `${open.repeat(depth)}${list}${']'.repeat(depth)}`;
      const took = (depth: number) => {
        const started = performance.now();
        parse(source(depth), LIMITS);
        return performance.now() - started;
      };
      took(1);
      const one = Math.max(20, took(1));
      const many = took(24);
      assert.ok(many < 8 * one, `${Math.round(many)}ms inside 24, ${Math.round(one)}ms inside one`);
    });
  }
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
    const element = nested(17, inner => `(_ % ${inner})`);
    const source = `[${times(400, () => element)}]`;
    const before = process.memoryUsage().rss;
    assert.throws(() => compileToSQL(parse(source, LIMITS), LIMITS), /compiled code .* longer than/);
    const grown = process.memoryUsage().rss - before;
    assert.ok(grown < 40 * LARGE.maxOutputLength!, `memory grew by ${Math.round(grown / 1e6)} MB`);
  });

  it('an operand written several times is walked once', () => {
    const source = nested(60, inner => `(_ % ${inner})`);
    within(BUDGET_MS, 'nested %', () => assert.throws(() => compileToSQL(parse(source, LIMITS), LIMITS), /compiled code .* longer than/));
  });
});

describe('Scope', () => {
  it('a name bound again is another binding for what comes after, and the same one before', () => {
    const first = new Scope(new Scope<number>().set('out', 0)).set('x', 1);
    const second = first.again().set('x', 2);
    const third = second.again().set('x', 3).set('y', 4);
    assert.deepStrictEqual([first, second, third].map(scope => scope.get('x')), [1, 2, 3]);
    assert.deepStrictEqual([first, second, third].map(scope => scope.has('y')), [false, false, true]);
    assert.deepStrictEqual([first, second, third].map(scope => scope.get('out')), [0, 0, 0]);
    // What an earlier one binds late is seen by those after it that do not bind it.
    first.set('z', 5).set('x', 6);
    assert.deepStrictEqual([first, second, third].map(scope => scope.get('z')), [5, 5, 5]);
    assert.deepStrictEqual([first, second, third].map(scope => scope.get('x')), [6, 2, 3]);
    // Two that come after the same one do not see each other.
    const other = first.again().set('y', 7);
    assert.deepStrictEqual([other.get('x'), other.get('y'), third.get('y'), second.has('y')], [6, 7, 4, false]);
  });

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

/**
 * An emission that asks twice for the text of an operand doubles the work at
 * every level when the operand is walked each time. That has been reported one
 * function at a time, so this nests every function in each of its own operands,
 * by the operands' declared types and by unknown ones, on every target.
 */
/** No emission on that target, at any depth: a list to shorten, never to pad. */
const UNMEASURED: string[] = [
  // SQL has no lambdas.
  'all on sql', 'any on sql', 'filter on sql', 'find on sql', 'map on sql', 'reduce on sql', 'sortBy on sql',
  // A template needs a field: nested among the constructs instead.
  'extract on javascript', 'extract on python', 'extract on ruby', 'extract on sql',
  // Its one operand is a function of the program, and its answer is not one:
  // a lambda is nested among the constructs instead.
  'assertFails on javascript', 'assertFails on python', 'assertFails on ruby', 'assertFails on sql',
].sort();

describe('Nesting a call in any operand costs its depth, not a power of it', () => {
  const TARGETS = {
    javascript: compileToJavaScript, ruby: compileToRuby, python: compileToPython, sql: compileToSQL,
  };
  /** The parser allows 100 levels, and an operator written in parentheses takes two. */
  const DEEPEST = 45;
  const LITERALS: Record<string, string> = {
    int: '1', float: '1.5', bool: 'true', string: "'a'", date: 'D2024-01-01', datetime: 'D2024-01-01T00:00:00',
    duration: 'P1D', interval: 'Interval({start: D2024-01-01T10:00:00, end: D2024-01-01T12:00:00})', object: '{a: 1}', array: '[1]',
    fn: 'fn( x ~> x )', null: 'null',
  };
  const OPERATORS: Record<string, string> = {
    add: '+', sub: '-', mul: '*', div: '/', mod: '%', pow: '^', lt: '<', gt: '>', lte: '<=', gte: '>=',
    eq: '==', neq: '!=', and: 'and', or: 'or',
  };
  const call = (name: string, args: string[]) => {
    if (name === 'neg' || name === 'pos') return `(${name === 'neg' ? '-' : '+'}(${args[0]}))`;
    if (name === 'not') return `(not (${args[0]}))`;
    if (name in OPERATORS) return `(${args[0]} ${OPERATORS[name]} ${args[1]})`;
    return `${name}(${args.join(', ')})`;
  };

  const shapes = new Map<string, Map<string, (inner: string) => string>>();
  const shape = (group: string, text: string, wrap: (inner: string) => string) => {
    if (!shapes.has(group)) shapes.set(group, new Map());
    shapes.get(group)!.set(text, wrap);
  };
  /** What stands where an operand of each kind is asked: by its type, then unknown. */
  const operands = (kind: string, name: string): string[] => {
    // A function that is called is written with the operands it is given.
    if (kind === 'fn') return [GIVEN[name] === 2 ? 'fn( x, y ~> x )' : LITERALS.fn, '.a'];
    return LITERALS[kind] ? [LITERALS[kind], '_'] : ['_'];
  };
  for (const name of eloTypeDefs.functionNames()) {
    // Emitted by the bits32 module only, which a source cannot name.
    if (/^(u32|xor32)$/.test(name)) continue;
    for (const signature of eloTypeDefs.signaturesOf(name)) {
      for (const choice of [0, 1]) {
        const args = signature.map(type => operands(type.kind, name)[choice] ?? '_');
        signature.forEach((_, position) => {
          const wrap = (inner: string) => call(name, args.map((arg, i) => (i === position ? inner : arg)));
          shape(name, wrap('•'), wrap);
        });
      }
    }
  }
  for (const text of [
    'if • then 1 else 2', 'if _ then • else 2', 'if _ then 1 else •', '(• | 1)', '(_ | •)', '[•, 1]', '{a: •}', '(•).a',
    '(let x = • in x)', '(let x = 1 in •)', '(guard • in 1)', '(guard _ in •)', '(• |> upper)',
    '(• in 0...2)', '(• in _..._)', '(1 in •...2)', '(1 in 0...•)', 'Interval({start: •, end: _})', 'Interval({start: _, end: •})',
    '(fn( x ~> x ))(•)', 'map([1], fn( x ~> • ))', 'Int(•)', 'fetch(•, .a.b)', 'fetch(•, {a: .b})', "extract(•, '{{a}}')",
  ]) shape('constructs', text, inner => text.replace('•', () => inner));

  /**
   * A function seldom takes its own result: `length(length(_))` has no
   * emission. So the result goes back in through something that forgets its
   * type, the first of these that the target compiles.
   */
  const FORGET: Array<(inner: string) => string> = [
    inner => inner,
    inner => `(if _ then ${inner} else _)`,
    inner => `at([${inner}], 0)`,
  ];
  const DEPTHS = [20, 30];
  const nest = (wrap: (inner: string) => string, forget: (inner: string) => string, depth: number) => {
    let source = '_';
    for (let level = 0; level < depth; level++) source = wrap(forget(source));
    return source;
  };
  /** How long it ran, and whether it ended without an error. */
  const timed = (run: () => unknown): { took: number; done: boolean } => {
    const started = performance.now();
    let done = true;
    try {
      run();
    } catch (error) {
      assert.ok(!(error instanceof RangeError), String(error));
      done = false;
    }
    return { took: performance.now() - started, done };
  };
  /** The time counts whether or not it compiles: a refusal that comes late is as slow. */
  const quick = (what: string, run: () => unknown): void => {
    let { took } = timed(run);
    // Once more before failing: a collection may have fallen in the first.
    if (took >= 250) ({ took } = timed(run));
    assert.ok(took < 250, `${what}: ${Math.round(took)}ms`);
  };

  it('reaches the functions', () => assert.ok(shapes.size > 100, `only ${shapes.size}`));

  /** Function and target pairs of which not even three levels compile, so that nothing was measured. */
  const unmeasured: string[] = [];

  for (const [group, wraps] of shapes) {
    it(group, () => {
      for (const [target, compile] of Object.entries(TARGETS)) {
        let measured = false;
        for (const [text, wrap] of wraps) {
          const forget = FORGET.find(f => timed(() => compile(parse(nest(wrap, f, 3), LIMITS), LIMITS)).done);
          if (!forget) continue;
          measured = true;
          for (const depth of DEPTHS) {
            let tree: ReturnType<typeof parse>;
            // Deeper than the parser allows, once the forgetting is counted.
            try { tree = parse(nest(wrap, forget, depth), LIMITS); } catch { continue; }
            quick(`${text} on ${target} at depth ${depth}`, () => compile(tree, LIMITS));
          }
          const tree = parse(nest(wrap, forget, DEPTHS[0]), LIMITS);
          quick(`${text} checked at depth ${DEPTHS[0]}`, () => typecheckWithAnnotations(tree, LIMITS));
        }
        if (!measured) unmeasured.push(`${group} on ${target}`);
      }
    });
  }

  it('measures every function on every target that has it', () => {
    assert.deepStrictEqual(unmeasured.sort(), UNMEASURED);
  });
});
