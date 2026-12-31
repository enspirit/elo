import { describe, it } from 'node:test';
import assert from 'node:assert';
import { DEFAULT_LIMITS, LIMIT_NAMES, Limits, limitFromText, limitsOf } from '../../src/limits';
import { parse, parseTypeExpr, splitProgramHeader } from '../../src/parser';
import { compile } from '../../src/compile';
import { compileToJavaScript } from '../../src/compilers/javascript';
import { compileToRuby } from '../../src/compilers/ruby';
import { compileToPython } from '../../src/compilers/python';
import { compileToSQL } from '../../src/compilers/sql';
import { typecheck } from '../../src/typecheck';
import { loadProgram, ModuleLoader } from '../../src/modules';
import { Work } from '../../src/work';
import { getPrelude } from '../../src/preludes';

/**
 * Every bound of the compiler is an option of the compile, with a default
 * made for an expression a person wrote. Each limit is shown three ways: the
 * default refuses, the limit lowered refuses sooner, the limit raised accepts.
 */

const TARGETS = { javascript: compileToJavaScript, ruby: compileToRuby, python: compileToPython, sql: compileToSQL };

function loader(sources: Record<string, string>): ModuleLoader {
  return (path: string) => {
    const id = path.replace(/^\.\//, '') + '.elo';
    if (!(id in sources)) throw new Error(`no module ${id}`);
    return { id, source: sources[id] };
  };
}

describe('Limits - the defaults', () => {
  // A list edited on purpose: a default raised is a decision about what one
  // compile may cost a host that changed nothing.
  it('are these', () => {
    assert.deepStrictEqual({ ...DEFAULT_LIMITS }, {
      maxSourceLength: 100_000,
      maxDepth: 100,
      maxAstValues: 100_000,
      maxOutputLength: 1_000_000,
      maxModules: 50,
      maxImportDepth: 8,
      maxTypeSize: 10_000,
      maxWorkPerNode: 16,
      maxStringLength: 1_000_000,
      maxSearchCost: 100_000_000,
      maxValueSize: 1_000_000,
      maxValueDepth: 100,
      maxAnswerLength: 10_000_000,
      maxRunDepth: 100,
      maxLetDepth: 8,
      maxLiteralDepth: 8,
      maxLambdaDepth: 4,
      maxCallDepth: 256,
      maxGuardDepth: 8,
      maxTypeDepth: 8,
      maxUnionMembers: 8,
      maxInferredUnionMembers: 32,
    });
  });

  it('cannot be changed in place', () => {
    assert.throws(() => { (DEFAULT_LIMITS as Limits).maxDepth = 1_000_000; });
    assert.strictEqual(limitsOf().maxDepth, 100);
  });

  it('are what a compile without options has', () => {
    assert.strictEqual(limitsOf(), DEFAULT_LIMITS);
    assert.deepStrictEqual(limitsOf({}), { ...DEFAULT_LIMITS });
    assert.deepStrictEqual(limitsOf({ maxDepth: 7 }), { ...DEFAULT_LIMITS, maxDepth: 7 });
  });
});

describe('Limits - what is not a limit is refused', () => {
  it('refuses a name that is not a limit', () => {
    assert.throws(() => limitsOf({ maxDepht: 5 } as Partial<Limits>), /'maxDepht' is not a limit/);
    assert.throws(() => parse('1', { limits: { depth: 5 } as Partial<Limits> }), /is not a limit/);
    for (const compileTo of Object.values(TARGETS)) {
      assert.throws(() => compileTo(parse('1'), { limits: { nope: 1 } as Partial<Limits> }), /is not a limit/);
    }
  });

  it('refuses what is not a whole number of at least one', () => {
    for (const value of [0, -1, 1.5, NaN, Infinity, '100', null, true, {}, 2 ** 60]) {
      for (const name of LIMIT_NAMES) {
        assert.throws(() => limitsOf({ [name]: value } as Partial<Limits>), /whole number/, `${name}=${String(value)}`);
      }
    }
  });

  it('refuses limits that are not an object', () => {
    for (const value of [5, 'maxDepth=5', null]) {
      assert.throws(() => limitsOf(value as unknown as Partial<Limits>), /must be an object/);
    }
  });

  it('reads one from text, as a command line gives it', () => {
    assert.deepStrictEqual(limitFromText('maxDepth=200'), { maxDepth: 200 });
    assert.deepStrictEqual(limitFromText('maxModules=3', { maxDepth: 200 }), { maxDepth: 200, maxModules: 3 });
    for (const text of ['', 'maxDepth', 'maxDepth=', 'maxDepth=-1', 'maxDepth=1e9', 'maxDepth= 5', 'maxDepth=0', 'nope=5', '__proto__=5', 'constructor=5']) {
      assert.throws(() => limitFromText(text), /limit/i, text);
    }
  });
});

describe('Limits - maxSourceLength', () => {
  const long = (n: number) => `'${'a'.repeat(n)}'`;

  it('refuses by default a source longer than a hundred thousand characters', () => {
    assert.throws(() => parse(long(100_000)), /longer than 100000 characters.*maxSourceLength/s);
    parse(long(99_000));
  });

  it('refuses before reading the source', () => {
    // Not valid Elo: a source past the limit is not looked at.
    assert.throws(() => parse('('.repeat(200_000)), /maxSourceLength/);
  });

  it('is an option of everything that reads a source', () => {
    const limits = { maxSourceLength: 10 };
    assert.throws(() => parse('1 + 2 + 3 + 4', { limits }), /longer than 10 characters/);
    assert.throws(() => parseTypeExpr('{ name: String }', { limits }), /maxSourceLength/);
    assert.throws(() => splitProgramHeader('let T = Int\n1 + 2', { limits }), /maxSourceLength/);
    assert.throws(() => loadProgram('let T = Int\n1 + 2', { limits }), /maxSourceLength/);
    assert.throws(() => compile('1 + 2 + 3 + 4', { limits }), /maxSourceLength/);
    assert.strictEqual(compile<() => number>('1 + 2', { limits })(), 3);
  });

  it('is the limit of a module too', () => {
    const sources = { 'm.elo': `let double = fn( x ~> x * 2 ) in { double: double }` };
    const program = "import { double } from './m'\ndouble(2)";
    loadProgram(program, { loader: loader(sources) });
    assert.throws(
      () => loadProgram(program, { loader: loader(sources), limits: { maxSourceLength: 45 } }),
      /maxSourceLength/
    );
  });

  it('raised, accepts', () => {
    const limits = { maxSourceLength: 1_000_000 };
    assert.strictEqual(compile<() => number>(`length(${long(200_000)})`, { limits })(), 200_000);
  });
});

describe('Limits - maxDepth', () => {
  const nested = (n: number) => '('.repeat(n) + '1' + ')'.repeat(n);

  it('names the limit when it refuses', () => {
    assert.throws(() => parse(nested(200)), /depth exceeded \(100\).*maxDepth/s);
  });

  it('lowered refuses sooner, raised accepts', () => {
    assert.throws(() => parse(nested(20), { limits: { maxDepth: 10 } }), /depth exceeded \(10\)/);
    const limits = { maxDepth: 400 };
    const ast = parse(nested(200), { limits });
    for (const compileTo of Object.values(TARGETS)) compileTo(ast, { limits });
    assert.deepStrictEqual(typecheck(ast, { limits }), []);
  });

  it('is the limit of the transform and of the checker, given an AST', () => {
    const limits = { maxDepth: 400 };
    const deep = parse('-'.repeat(150) + '1', { limits });
    for (const [target, compileTo] of Object.entries(TARGETS)) {
      assert.throws(() => compileTo(deep), /depth exceeded \(100\).*maxDepth/s, target);
      compileTo(deep, { limits });
    }
    assert.ok(typecheck(deep).some(d => /maxDepth/.test(d.message)));
    assert.deepStrictEqual(typecheck(deep, { limits }), []);
  });

  it('gives way to the older option of the same name', () => {
    assert.throws(() => parse(nested(20), { maxDepth: 10, limits: { maxDepth: 400 } }), /depth exceeded \(10\)/);
  });
});

describe('Limits - maxAstValues', () => {
  const list = (n: number) => `[${Array.from({ length: n }, () => '1').join(',')}]`;

  it('refuses by default an AST of more than a hundred thousand values', () => {
    const limits = { maxSourceLength: 1_000_000 };
    const ast = parse(list(40_000), { limits });
    for (const [target, compileTo] of Object.entries(TARGETS)) {
      assert.throws(() => compileTo(ast), /limit of 100000 values.*maxAstValues/s, target);
    }
    assert.throws(() => typecheck(ast), /maxAstValues/);
  });

  it('lowered refuses sooner, raised accepts', () => {
    const ast = parse(list(40_000), { limits: { maxSourceLength: 1_000_000 } });
    const limits = { maxAstValues: 1_000_000 };
    for (const [target, compileTo] of Object.entries(TARGETS)) {
      assert.throws(() => compileTo(parse(list(100)), { limits: { maxAstValues: 50 } }), /limit of 50 values/, target);
      compileTo(ast, { limits });
    }
    assert.deepStrictEqual(typecheck(ast, { limits }), []);
  });
});

describe('Limits - maxAstValues, for the type of the input', () => {
  // A type a host builds by hand may share its parts, which a parsed one
  // cannot: 22 levels of a record naming the level below twice is a tree of
  // four million types in 22 objects, and the checker read it as the tree.
  const shared = (levels: number) => {
    let type: unknown = { kind: 'type_ref', name: 'Int' };
    for (let i = 0; i < levels; i++) {
      type = { kind: 'type_schema', properties: [{ key: 'a', typeExpr: type }, { key: 'b', typeExpr: type }] };
    }
    return type as ReturnType<typeof parseTypeExpr>;
  };

  it('is checked to be a type, within the limit', () => {
    const started = Date.now();
    assert.throws(() => typecheck(parse('_'), { inputType: shared(22) }), /maxAstValues/);
    assert.ok(Date.now() - started < 2000, `took ${Date.now() - started} ms`);
    assert.throws(() => typecheck(parse('_'), { inputType: { kind: 'nope' } as never }), /Invalid AST/);
    assert.deepStrictEqual(typecheck(parse('_.a.b'), { inputType: shared(5) }), []);
    assert.deepStrictEqual(typecheck(parse('_.a'), { inputType: parseTypeExpr('{ a: Int }') }), []);
  });
});

describe('Limits - maxOutputLength', () => {
  it('lowered refuses sooner on every target, and names the limit', () => {
    const ast = parse(`upper('abc') + lower('DEF')`);
    for (const [target, compileTo] of Object.entries(TARGETS)) {
      assert.throws(() => compileTo(ast, { limits: { maxOutputLength: 10 } }), /longer than 10 characters.*maxOutputLength/s, target);
      compileTo(ast, { limits: { maxOutputLength: 10_000 } });
    }
  });

  it('refuses by default code of more than a million characters, and raised accepts', () => {
    const source = `[${Array.from({ length: 15_000 }, (_, i) => `upper('${'x'.repeat(60)}${i}')`).join(',')}]`;
    const ast = parse(source, { limits: { maxSourceLength: 2_000_000 } });
    assert.throws(() => compileToJavaScript(ast), /longer than 1000000 characters/);
    assert.ok(compileToJavaScript(ast, { limits: { maxOutputLength: 5_000_000 } }).length > 1_000_000);
  });
});

describe('Limits - maxModules and maxImportDepth', () => {
  /** A chain of `n` modules, each importing the next. */
  function chain(n: number): Record<string, string> {
    const sources: Record<string, string> = {};
    for (let i = 0; i < n; i++) {
      sources[`m${i}.elo`] = i === n - 1
        ? `let f = fn( x ~> x ) in { f: f }`
        : `import { f } from './m${i + 1}'\nlet g = fn( x ~> f(x) ) in { f: g }`;
    }
    return sources;
  }
  /** `n` modules side by side. */
  function wide(n: number): [string, Record<string, string>] {
    const sources: Record<string, string> = {};
    let program = '';
    for (let i = 0; i < n; i++) {
      sources[`w${i}.elo`] = `let f = fn( x ~> x ) in { f${i}: f }`;
      program += `import { f${i} } from './w${i}'\n`;
    }
    return [program + 'f0(1)', sources];
  }
  const main = "import { f } from './m0'\nf(1)";

  it('refuses by default imports more than eight deep', () => {
    loadProgram(main, { loader: loader(chain(8)) });
    assert.throws(() => loadProgram(main, { loader: loader(chain(9)) }), /more than 8 modules deep.*maxImportDepth/s);
  });

  it('maxImportDepth lowered refuses sooner, raised accepts', () => {
    assert.throws(
      () => loadProgram(main, { loader: loader(chain(5)), limits: { maxImportDepth: 3 } }),
      /more than 3 modules deep/
    );
    loadProgram(main, { loader: loader(chain(30)), limits: { maxImportDepth: 40 } });
  });

  it('refuses by default more than fifty modules', () => {
    const [few, fewSources] = wide(50);
    loadProgram(few, { loader: loader(fewSources) });
    const [many, manySources] = wide(51);
    assert.throws(() => loadProgram(many, { loader: loader(manySources) }), /more than 50 modules.*maxModules/s);
  });

  it('maxModules lowered refuses sooner, raised accepts', () => {
    const [program, sources] = wide(60);
    assert.throws(
      () => loadProgram(program, { loader: loader(sources), limits: { maxModules: 5 } }),
      /more than 5 modules/
    );
    loadProgram(program, { loader: loader(sources), limits: { maxModules: 100 } });
  });
});

describe('Limits - maxTypeSize', () => {
  /** A module whose type T doubles `n` times, and a small one beside it. */
  const doubling = (n: number) => {
    let source = 'T0 = { a: Int }\n';
    for (let i = 1; i <= n; i++) source += `T${i} = { l: T${i - 1}, r: T${i - 1} }\n`;
    return source + 'Small = { a: Int }\n';
  };
  const sources = { 'types.elo': doubling(14) };
  const big = "import { T14 } from './types'\n1";

  it('refuses by default a type of more than ten thousand types written out', () => {
    assert.throws(() => loadProgram(big, { loader: loader(sources) }), /'T14'.*more than 10000 types.*maxTypeSize/s);
  });

  it('lowered refuses sooner, raised accepts', () => {
    const small = "import { T3 } from './types'\n1";
    loadProgram(small, { loader: loader(sources) });
    assert.throws(() => loadProgram(small, { loader: loader(sources), limits: { maxTypeSize: 10 } }), /more than 10 types/);
    loadProgram(big, { loader: loader(sources), limits: { maxTypeSize: 1_000_000 } });
  });

  // A value is checked against a union one member after the other, so a type
  // that names the one before it in two members is checked twice per level: 543
  // characters took five seconds to refuse one small value, when they ran. What
  // a value may cost to check is what its type is, written out.
  const twice = (levels: number) => {
    let source = 'let T0 = Int';
    for (let i = 1; i <= levels; i++) source += `, T${i} = {a: T${i - 1}}|{a: T${i - 1}}`;
    return `${source} in _ |> T${levels}`;
  };

  it('is the limit of a type of the program too, on every target that has types', () => {
    for (const [target, compileTo] of Object.entries(TARGETS)) {
      if (target === 'sql') continue;
      compileTo(parse(twice(8)));
      assert.throws(() => compileTo(parse(twice(22))), /'T1\d'.*more than 10000 types.*maxTypeSize/s, target);
      compileTo(parse(twice(22)), { limits: { maxTypeSize: 100_000_000 } });
    }
  });

  it('counts a type once per mention, whatever it is named', () => {
    const wide = (n: number) => `let U = ${Array.from({ length: n }, (_, i) => `{a${i}: Int}`).join('|')}, T = [{ x: U, y: U }] in _ |> T`;
    const limits = { maxUnionMembers: 100, maxInferredUnionMembers: 100 };
    compileToJavaScript(parse(wide(100), { limits }), { limits });
    assert.throws(() => compileToJavaScript(parse(wide(100), { limits }), { limits: { ...limits, maxTypeSize: 300 } }), /'T'.*more than 300 types/s);
  });

  it('is about the type that is imported, not about its module', () => {
    loadProgram("import { Small } from './types'\n1", { loader: loader(sources) });
  });
});

describe('Limits - maxWorkPerNode', () => {
  const again = (work: Work, times: number) => { const node = {}; for (let i = 0; i < times; i++) work.visit(node); };

  it('refuses a stage that reads a node more often, and names the limit', () => {
    again(new Work('a stage'), 1000);
    assert.throws(() => again(new Work('a stage'), 1100), /a stage read its 1 parts.*maxWorkPerNode/s);
    assert.throws(() => again(new Work('a stage', 1), 1002), /maxWorkPerNode/);
    again(new Work('a stage', 500), 1400);
  });

  it('is accepted by every stage, and one read per part is enough for a program of today', () => {
    const source = `[${Array.from({ length: 800 }, (_, i) => `if _.a${i} > 1 then upper(_.b) | 'x' else trim(_.c)`).join(', ')}]`;
    const ast = parse(source);
    const limits = { maxWorkPerNode: 1 };
    for (const compileTo of Object.values(TARGETS)) compileTo(ast, { limits });
    typecheck(ast, { limits });
  });
});

/**
 * The limits that are met when the compiled code runs. They are written
 * into what runs: the helpers JavaScript and Ruby embed, the preludes of
 * Python and SQL. `test/acceptance/test-runtime-limits.js` runs them on the
 * four targets; here is that they are written, and JavaScript run.
 */
describe('Limits - maxStringLength, maxSearchCost and maxValueSize, of the compiled code', () => {
  // A type as deep as the values these tests build is deeper than a person writes one.
  const run = (source: string, limits?: Partial<Limits>) => compile<() => unknown>(source, { limits: { maxTypeDepth: 40, ...limits } })();

  it('maxStringLength: the default accepts, lowered refuses, and names the limit', () => {
    assert.strictEqual(run(`length('ab' * 30)`), 60);
    assert.throws(() => run(`'ab' * 30`, { maxStringLength: 50 }), /String length limit \(50\).*maxStringLength/);
    assert.throws(() => run(`padEnd('a', 60, '-')`, { maxStringLength: 50 }), /maxStringLength/);
    assert.throws(() => run(`join(['a', 'b'], '-' * 30 + '-' * 30)`, { maxStringLength: 50 }), /maxStringLength/);
    assert.throws(() => run(`patch([], .60, 1)`, { maxStringLength: 50 }), /maxStringLength/);
    assert.throws(() => run(`3 ^ 100`, { maxStringLength: 50 }), /maxStringLength/);
    assert.throws(() => run(`'ab' * 600000`), /String length limit \(1000000\)/);
    assert.strictEqual(run(`length('ab' * 600000)`, { maxStringLength: 2_000_000 }), 1_200_000);
  });

  it('maxSearchCost: the default accepts, lowered refuses, and names the limit', () => {
    assert.strictEqual(run(`contains('a' * 200, 'aa' * 10)`), true);
    for (const search of [`contains('a' * 200, 'aa' * 10)`, `indexOf('a' * 200, 'ab' * 10)`, `split('a' * 200, 'b' * 20)`,
      `replace('a' * 200, 'b' * 20, '')`, `replaceAll('a' * 200, 'b' * 20, '')`]) {
      assert.throws(() => run(search, { maxSearchCost: 100 }), /Text search limit \(100\).*maxSearchCost/, search);
      assert.doesNotThrow(() => run(search, { maxSearchCost: 10_000 }), search);
    }
  });

  it('maxValueSize: the default refuses a value shared thirty times, lowered refuses sooner, raised accepts', () => {
    const shared = (name: string, levels: number) => {
      let source = `${name}0 = [1]`;
      for (let i = 1; i <= levels; i++) source += `, ${name}${i} = [${name}${i - 1}, ${name}${i - 1}]`;
      return source;
    };
    const walks = (levels: number) => [
      `let ${shared('a', levels)}, ${shared('b', levels)} in a${levels} == b${levels}`,
      `let ${shared('a', levels)}, ${shared('b', levels)} in a${levels} != b${levels}`,
      `let ${shared('a', levels)} in length(String(a${levels}))`,
      `let ${shared('a', levels)}, ${shared('b', levels)} in contains([b${levels}], a${levels})`,
      `let ${shared('a', levels)}, ${shared('b', levels)} in length(unique([a${levels}, b${levels}]))`,
      `let T = ${'['.repeat(levels + 1)}Int${']'.repeat(levels + 1)} in let ${shared('a', levels)} in length(a${levels} |> T)`,
    ];
    // The text of a value is refused for its length before its walk is.
    for (const walk of walks(30)) assert.throws(() => run(walk), /(Value size|String length) limit \(1000000\).*(maxValueSize|maxStringLength)/, walk);
    for (const walk of walks(4)) {
      assert.doesNotThrow(() => run(walk), walk);
      assert.throws(() => run(walk, { maxValueSize: 20 }), /Value size limit \(20\).*maxValueSize/, walk);
      assert.doesNotThrow(() => run(walk, { maxValueSize: 200 }), walk);
    }
    const records = `let a0 = {a: 1}, a1 = {a: a0, b: a0}, a2 = {a: a1, b: a1}, a3 = {a: a2, b: a2} in deepMerge(a3, a3) == a3`;
    assert.strictEqual(run(records), true);
    assert.throws(() => run(records, { maxValueSize: 10 }), /maxValueSize/);
  });

  it('unique keeps the first of what == holds equal, whatever its kind', () => {
    assert.deepStrictEqual(run(`unique([1, 1.0, 2.5, 'a', '1', true, [1], [1], {a: 1}, {a: 1}, null, null, 2.5, 'a', false, 1])`),
      [1, 2.5, 'a', '1', true, [1], { a: 1 }, null, false]);
  });

  it('unique tells apart long texts whatever their characters, and counts what it reads of them', () => {
    // Long enough that the pieces of a text are read in pieces too, and one
    // that differs from another in one character wherever it stands.
    const program = (n: number) => `let s = 'a' * ${n}, other = fn( i ~> substring(s, 0, i) + 'b' + substring(s, 0, ${n} - i - 1) ) in
      let l = [s, other(0), other(1), other(4095), other(4096), other(${n / 2}), other(${n} - 1), s + 'a'] in
      [length(unique(l)), length(unique(l + l)), length(unique(map(l + l, fn( x ~> {k: [x]} ))))]`;
    for (const n of [10_000, 900_000]) {
      assert.deepStrictEqual(run(program(n)), [8, 8, 8], String(n));
    }
    // A short text that is written as the key of a long one is not that text.
    assert.strictEqual(run(`length(unique(['a' * 100, '#0', '0:' + 'a' * 100, 'S100:#0', '#1', '0,0', 'a' * 100]))`), 6);
    assert.throws(() => run(`length(unique(['a' * 900000]))`, { maxValueSize: 100 }), /maxValueSize/);
  });

  it('the dynamic path has the same limits', () => {
    assert.throws(() => run(`let f = fn( s, n ~> s * n ) in f('ab', 30)`, { maxStringLength: 50 }), /maxStringLength/);
    assert.throws(() => run(`let f = fn( s, x ~> contains(s, x) ) in f('a' * 200, 'aa' * 10)`, { maxSearchCost: 100 }), /maxSearchCost/);
  });

  it('are written into the helpers of Ruby, and into the preludes of Python and SQL', () => {
    const limits = { maxStringLength: 4321, maxSearchCost: 98765, maxValueSize: 1357 };
    const ruby = compileToRuby(parse(`contains(_.a, 'x') and length('ab' * _.n) > 0`), { limits });
    assert.match(ruby, /String length limit \(4321\)/);
    assert.match(ruby, /Text search limit \(98765\)/);
    assert.match(compileToRuby(parse(`_.a == _.b`), { limits }), /Value size limit \(1357\)/);
    assert.match(getPrelude('python', { limits }), /Value size limit \(1357\)/);
    for (const target of ['python', 'sql'] as const) {
      const prelude = getPrelude(target, { limits });
      assert.match(prelude, /String length limit \(4321\)/, target);
      assert.match(prelude, /Text search limit \(98765\)/, target);
      assert.doesNotMatch(prelude, /limit \(1000000\)/, target);
      assert.doesNotMatch(getPrelude(target), /4321|98765/, target);
      assert.match(getPrelude(target), /String length limit \(1000000\)/, target);
    }
  });

  it('no helper names the environment variable the limit used to be', () => {
    for (const target of ['javascript', 'ruby', 'python', 'sql'] as const) {
      assert.doesNotMatch(getPrelude(target), /ELO_MAX_STRING_LENGTH/, target);
    }
    const everyHelper = compileToJavaScript(parse(`contains(_.a, 'x') and length('ab' * _.n) > 0 and padStart(_.a, 3, '-') == join(_.l, '-')`));
    assert.doesNotMatch(everyHelper, /ELO_MAX_STRING_LENGTH/);
  });
});

/**
 * The limits on the shape of a program: how deep a construct is written inside
 * itself, how many types a union names. Low on purpose, checked on what the
 * parser answers and again where an AST enters the compiler (`src/nesting.ts`).
 */
describe('Limits - nesting and unions', () => {
  const lets = (n: number) => 'let a = 1 in '.repeat(n) + 'a';
  const SHAPES: Array<[keyof Limits, RegExp, (n: number) => string]> = [
    ['maxLetDepth', /`let` inside `let`/, lets],
    ['maxLetDepth', /`let` inside `let`/, n => 'let a = '.repeat(n) + '1' + ' in a'.repeat(n)],
    ['maxLiteralDepth', /records and lists inside one another/, n => '['.repeat(n) + '1' + ']'.repeat(n)],
    ['maxLiteralDepth', /records and lists inside one another/, n => '{a: '.repeat(n) + '1' + '}'.repeat(n)],
    ['maxLiteralDepth', /records and lists inside one another/, n => '[{a: '.repeat(n / 2) + '1' + '}]'.repeat(n / 2) + (n % 2 ? ' == [1]' : '')],
    ['maxLambdaDepth', /functions inside one another/, n => 'fn( x ~> '.repeat(n) + 'x' + ' )'.repeat(n)],
    ['maxCallDepth', /calls inside one another/, n => 'abs('.repeat(n) + '1' + ')'.repeat(n)],
    ['maxCallDepth', /calls inside one another/, n => 'patch({}, .a, '.repeat(n) + '1' + ')'.repeat(n)],
    ['maxCallDepth', /calls inside one another/, n => "replace('a', 'a', ".repeat(n) + "'b'" + ')'.repeat(n)],
    ['maxCallDepth', /calls inside one another/, n => `let f = fn( x ~> x ) in ${'f('.repeat(n - 1)}abs(1)${')'.repeat(n - 1)}`],
    ['maxGuardDepth', /guards and checks inside one another/, n => 'guard true in '.repeat(n) + '1'],
    ['maxGuardDepth', /guards and checks inside one another/, n => 'check 1 > 0 in '.repeat(n) + '1'],
    ['maxTypeDepth', /types inside one another/, n => `let T = ${'['.repeat(n)}Int${']'.repeat(n)} in 1`],
    ['maxTypeDepth', /types inside one another/, n => `let T = ${'{a: '.repeat(n)}Int${'}'.repeat(n)} in 1`],
    ['maxUnionMembers', /a union of \d+ types/, n => `let T = ${Array.from({ length: n }, (_, i) => `{a${i}: Int}`).join('|')} in 1`],
  ];

  for (const [limit, refusal, shape] of SHAPES) {
    const most = DEFAULT_LIMITS[limit];
    it(`${limit}: ${shape(2)} … accepted to ${most}, refused past it, by name`, () => {
      const named = new RegExp(`${refusal.source}.*'${limit}'`, 's');
      // A limit past `maxDepth` is met only by a host that raised that one.
      const base = most >= DEFAULT_LIMITS.maxDepth ? { maxDepth: 4 * most } : {};
      // The default refuses
      assert.doesNotThrow(() => compileToJavaScript(parse(shape(most), { limits: base }), { limits: base }), shape(most));
      assert.throws(() => parse(shape(most + 2), { limits: base }), named);
      // Lowered, sooner
      assert.throws(() => parse(shape(4), { limits: { [limit]: 2 } }), named);
      // Raised, accepted: by the parser and by what compiles its answer
      const limits = { ...base, [limit]: most + 4 };
      const ast = parse(shape(most + 2), { limits });
      for (const compileTo of [compileToJavaScript, compileToRuby, compileToPython]) assert.doesNotThrow(() => compileTo(ast, { limits }));
      // An AST never met the parser: every door refuses it with the default
      assert.throws(() => compileToJavaScript(ast, { limits: base }), named);
      assert.throws(() => compileToSQL(ast, { limits: base }), named);
      assert.throws(() => typecheck(ast, { limits: base }), named);
    });
  }

  it('a pipe of many steps is not refused: each step is a call in a call, and calls are cheap', () => {
    const pipe = "' ab '" + ' |> trim |> upper'.repeat(12);
    for (const compileTo of [compileToJavaScript, compileToRuby, compileToPython, compileToSQL]) assert.doesNotThrow(() => compileTo(parse(pipe)));
    assert.throws(() => parse(pipe, { limits: { maxCallDepth: 8 } }), /calls inside one another.*'maxCallDepth'/s);
  });

  it('the names of one let are not nested, nor are the elements of one list', () => {
    const names = Array.from({ length: 40 }, (_, i) => `a${i} = ${i}`).join(', ');
    assert.doesNotThrow(() => compileToJavaScript(parse(`let ${names} in [${Array.from({ length: 40 }, (_, i) => `[a${i}]`).join(', ')}]`)));
  });

  it('a type of the input and a type parsed apart are held to the same', () => {
    const deep = '['.repeat(12) + 'Int' + ']'.repeat(12);
    assert.throws(() => parseTypeExpr(deep), /maxTypeDepth/);
    const inputType = parseTypeExpr(deep, { limits: { maxTypeDepth: 20 } });
    assert.throws(() => typecheck(parse('_'), { inputType }), /maxTypeDepth/);
    assert.doesNotThrow(() => typecheck(parse('_'), { inputType, limits: { maxTypeDepth: 20 } }));
  });

  it('a type prelude is held to the same', () => {
    assert.throws(() => splitProgramHeader(`T = ${'['.repeat(12)}Int${']'.repeat(12)}\n1`), /maxTypeDepth/);
  });
});

describe('the answer of a program is walked before its host has it', () => {
  const shared = (levels: number): string => {
    let source = 'let a0 = [1]';
    for (let i = 1; i <= levels; i++) source += `, a${i} = [a${i - 1}, a${i - 1}]`;
    return `${source} in a${levels}`;
  };

  const run = (source: string, options?: { limits: Partial<Limits> }) => compile<(input: unknown) => unknown>(source, options);

  it('refuses by default a value that is a billion values written out', () => {
    assert.throws(() => run(shared(30))(null), /maxValueSize/);
  });

  it('refuses sooner when lowered, and accepts when raised', () => {
    assert.throws(() => run(shared(5), { limits: { maxValueSize: 50 } })(null), /Value size limit \(50\).*maxValueSize/);
    assert.deepStrictEqual(run(shared(1), { limits: { maxValueSize: 50 } })(null), [[1], [1]]);
    assert.ok(Array.isArray(run(shared(5), { limits: { maxValueSize: 200 } })(null)));
  });

  it('does not walk an answer Elo built as a value that holds no other', () => {
    for (const source of ['1 + 2', "upper('a')", 'length([1, 2]) > 1', 'let x = 1 in x', 'if true then 1 else 2']) {
      assert.ok(!compileToJavaScript(parse(source)).includes('kResult'), source);
    }
    for (const source of ['[1, 2]', '{a: 1}', '_', '_.a', 'if true then [1] else 2', 'let f = fn(x ~> x) in f(1)']) {
      assert.ok(compileToJavaScript(parse(source)).includes('kResult('), source);
      assert.ok(compileToRuby(parse(source)).includes('k_result('), source);
      assert.ok(compileToPython(parse(source)).includes('kResult('), source);
      if (!source.includes('fn(')) assert.ok(!compileToSQL(parse(source)).includes('esult'), source);
    }
  });
});

describe('a union the compiler forms is held to maxInferredUnionMembers', () => {
  // Nobody wrote these unions: each branch answers a record of another shape.
  const chain = (n: number): string =>
    Array.from({ length: n - 1 }, (_, i) => `if _.c${i} then {k${i}: 1} else `).join('') + `{k${n - 1}: 1}`;
  const list = (n: number): string => `[${Array.from({ length: n }, (_, i) => `{k${i}: 1}`).join(', ')}]`;
  const named = (n: number): string =>
    `let A = ${Array.from({ length: 8 }, (_, i) => `{a${i}: Int}`).join('|')}` +
    Array.from({ length: n }, (_, i) => `, B${i} = ${i === 0 ? 'A' : `B${i - 1}`}|{b${i}: Int}|{c${i}: Int}`).join('') + ` in 1`;
  const shapes: Array<[string, (n: number) => string, number, number]> = [
    ['the branches of a chain of if', chain, 32, 33],
    ['the elements of a list', list, 32, 33],
    ['a union written through names', named, 12, 13],
  ];
  const compilers: Array<[string, (source: string, limits?: Partial<Limits>) => unknown]> = [
    ['typecheck', (source, limits) => typecheck(parse(source), { limits })],
    ['JavaScript', (source, limits) => compileToJavaScript(parse(source), { limits })],
    ['Ruby', (source, limits) => compileToRuby(parse(source), { limits })],
    ['Python', (source, limits) => compileToPython(parse(source), { limits })],
  ];

  for (const [what, source, fits, over] of shapes) {
    for (const [target, run] of compilers) {
      it(`${what}, ${target}: the default accepts ${fits} and refuses more`, () => {
        run(source(fits));
        assert.throws(() => run(source(over)), /one of \d+ types.*maxInferredUnionMembers/);
      });
      it(`${what}, ${target}: lowered refuses sooner, raised accepts`, () => {
        assert.throws(() => run(source(fits), { maxInferredUnionMembers: 4 }), /more than 4.*maxInferredUnionMembers/);
        run(source(over), { maxInferredUnionMembers: 100 });
      });
    }
  }

  it('does not count the same shape twice, nor a limit of an earlier compile', () => {
    compileToJavaScript(parse(`[${Array(100).fill('{k: 1}').join(', ')}]`));
    compileToJavaScript(parse(list(40)), { limits: { maxInferredUnionMembers: 100 } });
    assert.throws(() => compileToJavaScript(parse(list(40))), /maxInferredUnionMembers/);
  });
});

describe('a value goes no deeper than maxValueDepth where it is walked', () => {
  const run = (source: string, limits?: Partial<Limits>) => compile<(input: unknown) => unknown>(source, { limits })(null);
  const deep = (name: string, levels: number): string => {
    let source = `${name}0 = [1]`;
    for (let i = 1; i <= levels; i++) source += `, ${name}${i} = [${name}${i - 1}]`;
    return source;
  };
  const walks: Array<[string, (n: number) => string]> = [
    ['==', n => `let ${deep('a', n)}, ${deep('b', n)} in a${n} == b${n}`],
    ['String', n => `let ${deep('a', n)} in length(String(a${n})) > 0`],
    ['contains', n => `let ${deep('a', n)}, ${deep('b', n)} in contains([a${n}], b${n})`],
    ['unique', n => `let ${deep('a', n)}, ${deep('b', n)} in length(unique([a${n}, b${n}])) == 1`],
    ['the answer', n => `let ${deep('a', n)} in a${n}`],
  ];

  for (const [what, source] of walks) {
    it(`${what}: the default accepts 90 levels and refuses 2,000 as an Elo failure`, () => {
      assert.ok(run(source(90)));
      assert.throws(() => run(source(2000)), /Value depth limit \(100\).*maxValueDepth/);
    });
    it(`${what}: lowered refuses sooner, raised accepts`, () => {
      assert.throws(() => run(source(20), { maxValueDepth: 10 }), /Value depth limit \(10\).*maxValueDepth/);
      assert.ok(run(source(150), { maxValueDepth: 200 }));
    });
  }

  it('counts the levels of one walk, not of the walks before it', () => {
    const many = `let ${deep('a', 60)}, ${deep('b', 60)} in [${Array(5).fill('a60 == b60').join(', ')}]`;
    assert.deepStrictEqual(run(many), [true, true, true, true, true]);
  });

  it('is written into the prelude of Python and the helpers of Ruby', () => {
    assert.match(compileToRuby(parse('[1] == [1]'), { limits: { maxValueDepth: 7 } }), /Value depth limit \(7\)/);
    assert.match(getPrelude('python', { limits: { maxValueDepth: 7 } }), /Value depth limit \(7\)/);
  });
});

describe('the answer of a program is data of a bounded length', () => {
  const run = (source: string, limits?: Partial<Limits>) => compile<(input: unknown) => unknown>(source, { limits })(null);

  it('counts the characters of its strings and keys: the default refuses, lowered sooner, raised accepts', () => {
    const held = "let s = 'a' * 1000000, a = [s, s, s, s, s, s, s, s, s, s], b = [a, a] in b";
    assert.throws(() => run(held), /Answer length limit \(10000000\).*maxAnswerLength/);
    assert.ok(run(held, { maxAnswerLength: 30_000_000 }));
    assert.ok(run("['a' * 1000000]"));
    assert.throws(() => run("['abc', 'def']", { maxAnswerLength: 5 }), /Answer length limit \(5\).*maxAnswerLength/);
    assert.throws(() => run('{abcdef: 1}', { maxAnswerLength: 5 }), /maxAnswerLength/);
    assert.deepStrictEqual(run("['abc', 'de']", { maxAnswerLength: 5 }), ['abc', 'de']);
  });

  it('refuses a function inside a record or a list, and keeps an answer that is a function', () => {
    assert.throws(() => run('{amount: 10, toJSON: fn(k ~> {amount: 999})}'), /holds a function/);
    assert.throws(() => run('[[fn(x ~> x)]]'), /holds a function/);
    assert.throws(() => run('let f = fn(x ~> {g: fn(y ~> x)}) in f(1)'), /holds a function/);
    assert.strictEqual(typeof run('fn(x ~> x * 2)'), 'function');
    assert.strictEqual(typeof run('let f = fn(x ~> fn(y ~> x)) in f(1)'), 'function');
    assert.strictEqual(run('let r = {f: fn(x ~> x * 2)} in r.f(4)'), 8);
  });

  it('is written into the helpers of Ruby and the prelude of Python', () => {
    assert.match(compileToRuby(parse('[1]'), { limits: { maxAnswerLength: 77 } }), /Answer length limit \(77\)/);
    assert.match(getPrelude('python', { limits: { maxAnswerLength: 77 } }), /Answer length limit \(77\)/);
  });
});

describe('two numbers multiply through the helper on Ruby and Python', () => {
  it('whatever the operands are, a number written in the program too', () => {
    for (const source of ['let a = 3 ^ 4 in a * a', 'let a = 3 ^ 4 in a * 2', 'let a = 1.5 + 1 in a * a']) {
      assert.match(compileToRuby(parse(source)), /k_times\(v_a, (v_a|2)\)/, source);
      assert.match(compileToPython(parse(source)), /kTimes\(v_a, (v_a|2)\)/, source);
    }
  });
});

describe('a whole number is one a float holds, on Ruby and Python', () => {
  it('sums and differences go through the helper too, unless both are written in the program', () => {
    assert.match(compileToRuby(parse('let a = 3 ^ 4 in a + a')), /k_plus\(v_a, v_a\)/);
    assert.match(compileToRuby(parse('let a = 3 ^ 4 in a - 1')), /k_minus\(v_a, 1\)/);
    assert.match(compileToPython(parse('let a = 3 ^ 4 in a + a')), /kPlus\(v_a, v_a\)/);
    assert.match(compileToPython(parse('let a = 3 ^ 4 in a - 1')), /kMinus\(v_a, 1\)/);
    assert.strictEqual(compileToPython(parse('1 + 2')), '(lambda _: 1 + 2)');
    assert.ok(compileToRuby(parse('1 - 2')).endsWith('{ 1 - 2 }'));
  });

  it('is not a limit of the compile: the helpers say 1024 bits whatever maxStringLength is', () => {
    const code = compileToRuby(parse('let a = 3 ^ 4 in a * a'), { limits: { maxStringLength: 50 } });
    assert.match(code, /a whole number is one a float holds, of at most 1024 bits/);
    assert.doesNotMatch(code, /Multiplication result exceeds/);
  });

  it('leaves JavaScript, which computes in floats, as it was', () => {
    assert.strictEqual(compile<(i: unknown) => unknown>('10 ^ 400 > 1')(null), true);
  });
});
