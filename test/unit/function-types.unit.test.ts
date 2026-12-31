import { describe, it } from 'node:test';
import assert from 'node:assert';
import { parse } from '../../src/parser';
import { transform } from '../../src/transform';
import { typecheck } from '../../src/typecheck';
import { compile } from '../../src/compile';
import { compileToRuby } from '../../src/compilers/ruby';
import { getPrelude } from '../../src/preludes';
import { readFunctions, showFunctionType } from '../../src/functions';
import { Limits } from '../../src/limits';
import { LARGE } from '../support/large';

// In a record: what a program answers as such is given what a host has, which
// is data. Its fields are read, or they would be data too.
const typeOf = (source: string) =>
  showFunctionType(readFunctions(parse(`let read = [_.it, _.a, _.b, _.f] in {it: ${source}}`)).type)
    .replace(/^\{it: (.*)\}$/, '$1');

/** Refused by the transform, and reported by the checker with the same words. */
function refused(source: string, message: RegExp): void {
  assert.throws(() => transform(parse(source)), message, source);
  const said = typecheck(parse(source)).filter((each) => each.code === 'not-allowed').map((each) => each.message);
  assert.ok(said.some((each) => message.test(each)), `the checker says ${JSON.stringify(said)} of ${source}`);
}

describe('The type of a function is inferred', () => {
  const TYPES: Array<[string, string]> = [
    ['fn(x ~> x + 1)', '(a ~> Any)'],
    ['fn(x ~> x)', '(a ~> a)'],
    ['fn(g ~> g(1))', '((Any ~> a) ~> a)'],
    ['fn(xs, g ~> map(xs, g))', '([a], (a ~> b) ~> [b])'],
    ['fn(xs, g ~> filter(xs, g))', '([a], (a ~> Any) ~> [a])'],
    ['fn(xs, g ~> find(xs, g))', '([a], (a ~> Any) ~> a)'],
    ['fn(xs, g ~> reduce(xs, 0, g))', '([a], (Any, a ~> Any) ~> Any)'],
    ['fn(f, g ~> fn(x ~> f(g(x))))', '((a ~> b), (c ~> a) ~> (c ~> b))'],
    ['fn(v, o ~> o.format(v))', '(a, {format: (a ~> b)} ~> b)'],
    ['fn(g ~> assertFails(g))', '(( ~> Any) ~> Any)'],
    ['{a: 1, f: fn(x ~> 1)}', '{f: (a ~> Any)}'],
    ['[fn(x ~> x)]', '[(a ~> a)]'],
    ['[fn(x ~> x), fn(x ~> 1)]', '[(a ~> Any)]'],
    ['[{a: fn(x ~> x), b: 1}, {a: fn(x ~> 1)}]', '[{a: (a ~> Any)}]'],
    ['[fn(x ~> x), fn(x, y ~> x)]', 'Any'],
    ['[fn(x ~> x), 1]', 'Any'],
    ['[1, 2]', 'Any'],
    ['[]', 'Any'],
    ['_', 'Any'],
  ];
  for (const [source, type] of TYPES) it(`${source} is ${type}`, () => assert.strictEqual(typeOf(source), type));

  it('a type is cut where it is long, and not written out', () => {
    let source = 'let p0 = fn(x ~> x)';
    for (let i = 1; i < 12; i++) source += `, p${i} = fn(x ~> {a: p${i - 1}, b: p${i - 1}})`;
    assert.ok(typeOf(`(${source} in p11)`).length < 400);
  });
});

describe('A function never reaches itself', () => {
  const never = /cannot be called as a function|has to be .*, and is |gives a function to itself/;
  const LOOPS = [
    '(fn(x ~> (x)(x)))(fn(x ~> (x)(x)))',
    'fn(x ~> x(x))',
    'let w = fn(g ~> map([g], g)) in w(w)',
    'let w = fn(g ~> filter([g], g)) in w(w)',
    'let w = fn(g ~> reduce([g], g, fn(a, b ~> g(g)))) in w(w)',
    'let o = {f: fn(x ~> x.f(x))} in o.f(o)',
    'let o = {f: fn(x ~> map([x], x.f))} in o.f(o)',
    'let l = [fn(x ~> first(x)(x))] in first(l)(l)',
    'let k = fn(g ~> fn(x ~> g)), w = fn(h ~> map([h], h)) in k(w)(0)(w)',
    'let w = fn(h ~> map([h], h)), l = fn(f ~> fn(y ~> f(y))) in l(w)(w)',
    'let w = fn(h ~> map([h], h)), v = fn(x ~> if true then x else fn(y ~> 1)) in v(w)(w)',
    'let w = fn(h ~> map([h], h)) in reduce([w], w, fn(a, f ~> a(f)))',
    'let w = fn(h ~> map([h], h)), o = {a: w} in map([w], o.a)',
    'let z = fn(f ~> (fn(x ~> f(x(x))))(fn(x ~> f(x(x))))) in z(fn(s ~> 1))',
    'let w = fn(h ~> map([h], fn(g ~> g(h)))) in w(w)',
    'let w = fn(xs ~> map(xs, fn(g ~> g(xs)))) in w([w])',
    'let l = [fn(xs ~> map(xs, fn(g ~> g(xs))))] in map(l, fn(g ~> g(l)))',
    'let l = [{f: fn(o ~> o.f(o))}] in map(l, fn(o ~> o.f(o)))',
    'let w = fn(xs ~> any(xs, fn(g ~> g(xs)))) in w(filter([w], fn(g ~> true)))',
    'let w = fn(g ~> find([g], fn(h ~> true))(g)) in w(w)',
    'let w = fn(xs ~> map(xs, fn(ys ~> map(ys, fn(g ~> g(xs)))))) in w([[w]])',
    'let w = fn(g ~> map(map([g], fn(h ~> fn(x ~> h(x)))), fn(k ~> k(g)))) in w(w)',
    'let w = fn(xs ~> map(sortBy(xs, .n), fn(o ~> o.f(xs)))) in w([{n: 1, f: w}])',
    'let o = {f: fn(x, n ~> x.f(x, n))}, call = fn(r, n ~> r.f(r, n)) in call(o, 1)',
    'let o = {f: fn(x ~> 1)}, p = {f: fn(x ~> (if true then o else x).f(x))} in p.f(p)',
  ];
  for (const source of LOOPS) it(`refuses ${source}`, () => refused(source, never));

  it('refuses what is not known to be a function of the program', () => {
    for (const source of [
      '_.f(1)', 'let g = _.f in g(1)', 'first([fn(x ~> 1)])(1)', '(.a)({a: 1})', 'map([1], _.f)',
      '(_.f | fn(y ~> y))(1)', 'let show = fn(o ~> o.format(1)) in show(_)', 'let show = fn(o ~> o.format(1)) in show({a: 1})',
      'let hi = fn(g ~> g(1)) in hi(5)',
      'map(_.fs, fn(g ~> g(1)))', 'map([fn(a ~> 1), 2], fn(g ~> g(1)))', 'map([fn(a ~> 1), _.f], fn(g ~> g(1)))',
      'map([{f: fn(a ~> 1)}, {f: _.f}], fn(o ~> o.f(1)))', 'map([{f: fn(a ~> 1)}, {}], fn(o ~> o.f(1)))',
      'map([fn(x ~> x), fn(x, y ~> x)], fn(g ~> g(1)))', 'let each = fn(gs ~> map(gs, fn(g ~> g(1)))) in each(_)',
      'map([fn(x ~> x)] + _.fs, fn(g ~> g(1)))', 'map([fn(x ~> x)] | _.fs, fn(g ~> g(1)))',
      'reduce([fn(x ~> x)], _.f, fn(a, g ~> g(a)(1)))', 'fn(gs ~> map(gs, fn(g ~> g(1))))',
    ]) refused(source, never);
  });

  it('refuses a number of operands that is not the one taken, whichever way the function came', () => {
    for (const source of [
      'let f = fn(x ~> x) in f(1, 2)', 'map([1], fn(a, b ~> a))', 'let hi = fn(g ~> g(1, 2)) in hi(fn(x ~> x))',
      'fn(g ~> g(1) + g(1, 2))', 'let hi = fn(xs, g ~> map(xs, g)) in hi([1], fn(a, b ~> a))',
    ]) refused(source, /takes \d operands? and is given \d/);
  });

  it('says what it expected and what it was given', () => {
    refused('let hi = fn(xs, g ~> map(xs, g)) in hi([1], 5)', /Operand 2 of 'hi' has to be \(Any ~> a\), and is Any/);
    refused('let w = fn(g ~> map([g], g)) in w(w)', /gives a function to itself/);
    refused('map([fn(g ~> g(1)), fn(x ~> x + 1)], fn(f ~> f(2)))', /Operand 1 of 'f'|Operand 2 of map\(\) has to be/);
    refused('fn(o ~> [o.f(1), map(o, fn(x ~> x))])', /is a list here, and a function read from a field of it is called/);
  });
});

describe('What is accepted', () => {
  const run = (source: string, limits?: Partial<Limits>) => compile<(input: unknown) => unknown>(source, { limits })(null);

  it('a parameter is data wherever it is not called', () => {
    for (const source of [
      'let f = fn(o ~> o.total) in f(_)', 'let f = fn(o ~> o.a.b + o.a.c) in f({a: 1})', 'let f = fn(x ~> [x, 1]) in f(fn(y ~> y))',
      'let f = fn(o ~> merge(o, {a: o.a})) in f({a: 1}) == f({b: 2})', 'fn(c, x ~> if c then x else 1)', 'let f = fn(x ~> x.a) in f(fn(y ~> y))',
      'let f = fn(o ~> {self: o, a: o.a}) in f(f({a: 1}))',
    ]) assert.doesNotThrow(() => transform(parse(source)), source);
  });

  it('a parameter named as a standard function is that function where it is called', () => {
    assert.strictEqual(run("let f = fn(upper ~> upper('a')) in f(1)"), 'A');
  });

  it('a function read from a record may be given that record: it is data there', () => {
    assert.strictEqual(run("let o = {name: 'a', hello: fn(self ~> 'hi ' + self.name)}, greet = fn(x ~> x.hello(x)) in greet(o)"), 'hi a');
  });

  it('a name bound by let is typed afresh at each use', () => {
    assert.strictEqual(run('let ap = fn(f ~> fn(x ~> f(x))), inc = fn(n ~> n + 1) in ap(ap(inc))(1) + ap(ap)(inc)(1)'), 4);
  });

  it('is a list of functions, or of records that hold some, that take the same', () => {
    assert.deepStrictEqual(run('map([fn(x ~> x + 1), fn(x ~> x * 5)], fn(f ~> f(2)))'), [3, 10]);
    assert.deepStrictEqual(run('let ap = fn(fs, v ~> map(fs, fn(f ~> f(v)))) in [ap([fn(x ~> x + 1)], 1), ap([fn(s ~> upper(s))], \'a\')]'), [[2], ['A']]);
    assert.deepStrictEqual(run('map(map([1, 2], fn(n ~> fn(x ~> x + n))), fn(plus ~> plus(10)))'), [11, 12]);
  });

  it('is typed strictly too', () => {
    for (const source of [
      'let mk = fn(a ~> fn(b ~> a + b)) in mk(1)(2)',
      'let twice = fn(f ~> fn(x ~> f(f(x)))) in twice(twice)(fn(x ~> x + 1))(0)',
      'let show = fn(v, o ~> o.format(v)) in show(1, {format: fn(n ~> n + 1)})',
    ]) assert.deepStrictEqual(typecheck(parse(source), { strict: true }), [], source);
  });
});

describe('A function runs no deeper than maxRunDepth inside others', () => {
  const run = (source: string, limits?: Partial<Limits>) => compile<(input: unknown) => unknown>(source, { limits })(null);
  const tower = (levels: number) =>
    `let twice = fn(f ~> fn(x ~> f(f(x)))) in twice${'(twice)'.repeat(levels)}(fn(x ~> x + 1))(0)`;
  const chain = (functions: number) => {
    let source = 'let f0 = fn(x ~> x)';
    for (let i = 1; i <= functions; i++) source += `, f${i} = fn(x ~> f${i - 1}(x))`;
    return `${source} in f${functions}(1)`;
  };
  const through = (levels: number) =>
    `let twice = fn(f ~> fn(x ~> f(f(x)))), in1 = fn(g ~> fn(x ~> first(map([x], g)))) in twice${'(twice)'.repeat(levels)}(in1)(fn(x ~> x + 1))(0)`;

  it('the default accepts what a person writes, and refuses a tower as an Elo failure', () => {
    assert.strictEqual(run(tower(2)), 16);
    assert.strictEqual(run(tower(3)), 65536);
    assert.throws(() => run(tower(4)), /Run depth limit \(100\).*maxRunDepth/);
    assert.throws(() => run(through(3)), /Run depth limit \(100\).*maxRunDepth/);
  });
  it('lowered refuses sooner, raised accepts', () => {
    assert.strictEqual(run(chain(90)), 1);
    assert.throws(() => run(chain(90), { maxRunDepth: 50 }), /Run depth limit \(50\).*maxRunDepth/);
    assert.throws(() => run(chain(150)), /maxRunDepth/);
    assert.strictEqual(run(chain(150), { maxRunDepth: 200 }), 1);
  });
  it('counts the functions running, and not those that have answered', () => {
    assert.strictEqual(run(`let f = fn(x ~> x + 1) in ${'f('.repeat(60)}0${')'.repeat(60)} + ${'f('.repeat(30)}0${')'.repeat(30)}`), 90);
    const g = compile<(input: unknown) => (n: number) => number>('let f = fn(x ~> x + 1) in fn(x ~> f(f(x)))')(null);
    for (let i = 0; i < 300; i++) assert.strictEqual(g(i), i + 2);
  });
  it('and is counted back when a function fails', () => {
    const caught = `assertFails(fn( ~> f(0)))`;
    assert.strictEqual(run(`let f = fn(x ~> fail('no')) in all([${Array(150).fill('1').join(', ')}], fn(n ~> ${caught}))`), true);
  });
  it('is written into the helpers of Ruby and the prelude of Python', () => {
    assert.match(compileToRuby(parse('let f = fn(x ~> x) in f(1)'), { limits: { maxRunDepth: 7 } }), /Run depth limit \(7\)/);
    assert.match(getPrelude('python', { limits: { maxRunDepth: 7 } }), /Run depth limit \(7\)/);
  });
});

describe('Reading the functions of a program is counted work', () => {
  const within = (ms: number, work: () => void) => {
    work();
    const started = performance.now();
    work();
    const took = performance.now() - started;
    assert.ok(took < ms, `${Math.round(took)}ms`);
  };
  const names = (n: number, first: string, next: (previous: string) => string) => {
    let source = `let p0 = ${first}`;
    for (let i = 1; i <= n; i++) source += `, p${i} = ${next(`p${i - 1}`)}`;
    return `${source} in p${n}`;
  };
  const SHAPES: Record<string, string> = {
    // The shape that makes the inference of ML exponential: a pair of itself.
    'a pair of the function before, twice': names(40, 'fn(x ~> x)', (p) => `fn(x ~> let y = fn(z ~> ${p}(z)) in fn(k ~> k(y, y)))`),
    'a pair written as a function': names(40, 'fn(a, k ~> k(a, a))', (p) => `fn(a, k ~> ${p}(fn(j ~> ${p}(a, j)), k))`),
    'a record of the one before': names(400, '{a: fn(x ~> x)}', (p) => `{a: ${p}, b: ${p}}`),
    'a function that answers the one before': names(90, 'fn(x ~> x)', (p) => `fn(x ~> ${p})`),
  };
  for (const [name, source] of Object.entries(SHAPES)) {
    it(`${name}: answers or refuses, at once`, () => within(2000, () => {
      try {
        readFunctions(parse(source, { limits: LARGE }), { limits: LARGE });
      } catch (error) {
        assert.match(String(error), /too much work|nested/);
      }
    }));
  }
  it('a record of many functions, used many times, costs what is read of it', () => {
    const fields = Array.from({ length: 300 }, (_, i) => `f${i}: fn(x ~> x)`).join(', ');
    const uses = Array.from({ length: 300 }, (_, i) => `o.f${i}(${i})`).join(', ');
    within(500, () => readFunctions(parse(`let o = {${fields}} in [${uses}]`)));
  });
});
