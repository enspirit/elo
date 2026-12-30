import { describe, it } from 'node:test';
import assert from 'node:assert';
import { parse } from '../../src/parser';
import { transform } from '../../src/transform';
import { typecheck } from '../../src/typecheck';
import { compile } from '../../src/compile';
import { loadProgram, scopeProgram } from '../../src/modules';

/**
 * The programs the review of the function types got through them, and what is
 * near. Each called what the host had put in the input, called itself, or took
 * the compiler down.
 */
function refused(source: string, message = /cannot be called|has to be|gives a function to itself|branches of an 'if'/): void {
  assert.throws(() => transform(parse(source)), message, source);
  assert.ok(typecheck(parse(source)).some((each) => message.test(each.message)), `the checker accepts ${source}`);
}

const APP = `let r = fn(p ~> if 1 < 2 then {f: fn(x ~> p(x))} else {f: fn(h ~> h(1))}),
  app = fn(v, w ~> r(fn(h ~> h(1)(w))).f(fn(y ~> v)))`;

describe('What a choice asks of its sides is not lost', () => {
  it('when the choice is of records, under a let', () => refused(`${APP} in app(_.go, 'id')`));
  it('and no function is given itself through one', () => refused(`${APP}, d = fn(x ~> app(x, x)) in app(d, d)`));
  it('nor when the records are in records', () => refused(
    `let r = fn(p ~> {o: if 1 < 2 then {i: {f: fn(x ~> p(x))}} else {i: {f: fn(h ~> h(1))}}}),
     app = fn(v, w ~> r(fn(h ~> h(1)(w))).o.i.f(fn(y ~> v))) in app(_.go, 'id')`));
  it('nor through a function that answers the choice', () => refused(
    `let r = fn(p ~> fn(z ~> if 1 < 2 then {f: fn(x ~> p(x))} else {f: fn(h ~> h(1))})),
     app = fn(v, w ~> r(fn(h ~> h(1)(w)))(0).f(fn(y ~> v))) in app(_.go, 'id')`));
  it('nor in a field of a record written outside every function', () => refused(
    `let o = {k: {r: fn(p ~> if 1 < 2 then {f: fn(x ~> p(x))} else {f: fn(h ~> h(1))})}},
     app = fn(v, w ~> o.k.r(fn(h ~> h(1)(w))).f(fn(y ~> v))) in app(_.go, 'id')`));
  it('nor in a choice of such records', () => refused(
    `let q = fn(p ~> if 1 < 2 then {f: fn(x ~> p(x))} else {f: fn(h ~> h(1))}),
     o = if 1 < 2 then {r: q, s: 1} else {r: q}, z = {o: o},
     app = fn(v, w ~> z.o.r(fn(h ~> h(1)(w))).f(fn(y ~> v))) in app(_.go, 'id')`));
  it('when the sides do not agree', () => refused(
    `let g = fn(h, w, p ~> let u = p.f(1), v = h(p), n = w({f: 5}),
       k = if 1 < 2 then fn(q ~> h(q)) else fn(q ~> w(q)) in u)
     in g(fn(x ~> 1), fn(x ~> 1), {f: _.go})`));
});

describe('A type that would hold itself is data on both sides', () => {
  // `x` is what `h` takes, and what `h` takes holds `x`: `x` is data, so
  // what `h` calls of it is not there.
  it('and data is not given where a function is taken', () => refused(
    `fn(k ~> k)(fn(x, h ~> let a = h({g: fn(y ~> y), x: x}), b = h(x) in a))(_.go, fn(o ~> o.g(1)))`));
});

describe('What is asked of a parameter reaches a record bound to it', () => {
  it('and no host function is called', () => refused(
    `let o = {f: fn(x ~> x)}, u = {f: fn(h ~> let c = h('id') in h)},
     r = fn(k, q ~> let a = k(o), b = k(q) in if 1 > 2 then q else u) in r(fn(z ~> 1), o).f(_.go)`));
  it('and no function is given itself', () => refused(
    `let o = {f: fn(x, y ~> x)}, u = {f: fn(x, y ~> let c = x(y) in x)},
     r = fn(k, q ~> let a = k(o), b = k(q) in if 1 > 2 then q else u),
     d = fn(x ~> r(fn(z ~> 1), o).f(x, x)) in d(d)`));
});

describe('A function nobody looked at does not reach the host', () => {
  const HIDDEN = ['if 1 < 2 then fn(g ~> g(1)) else 3', 'if 1 < 2 then fn(g ~> g(1)) else fn(a, b ~> 3)',
    'fn(g ~> g(1)) | 3', 'first([fn(g ~> g(1))])'];
  for (const source of HIDDEN) {
    it(source, () => assert.throws(() => compile<(input: null) => unknown>(source)(null), /holds a function/));
  }
  it('nor from a function that is answered', () => {
    const f = compile<(input: null) => (x: number) => unknown>('fn(x ~> if x > 0 then fn(g ~> g(x)) else null)')(null);
    assert.throws(() => f(1), /holds a function/);
    assert.strictEqual(f(0), null);
  });
});

describe('Ordinary programs have a type', () => {
  const accepted = (source: string) => assert.doesNotThrow(() => transform(parse(source)), source.slice(0, 200));
  const many = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i)).join(', ');
  it('a walk of a tree', () => accepted(
    'let h = fn(n ~> n.v), f = fn(show, node ~> [show(node), show(node.next)]) in f(h, {v: 1, next: {v: 2}})'));
  it('a record of many functions given at each use', () => {
    accepted(`let m = {${many(400, (i) => `f${i}: fn(x ~> x)`)}}, g = fn(h ~> 1) in [${many(400, () => 'g(m)')}]`);
    accepted(`let m = {${many(300, (i) => `f${i}: fn(x ~> x)`)}}, g = fn(h ~> h.f1) in [${many(300, () => 'g(m)')}]`);
  });
});

describe('Every refusal says why', () => {
  it('when one call of a type two modules use would be of two functions', () => {
    const files: Record<string, string> = {
      m: 'T = Int(i | abs(i) > 2)',
      n: '{abs: fn(x ~> x)}',
      a: "import { T } from 'm'\nimport { abs } from 'n'\n{f: fn(x ~> [x |> T, abs(x)] | 0)}",
    };
    const program = loadProgram("import { T } from 'm'\nimport { f } from 'a'\n[_ |> T, f(_)]", { loader: (id) => ({ id, source: files[id] }) });
    const ast = scopeProgram(program, parse(program.body));
    assert.throws(() => transform(ast), /'abs' is a function of the program at one place and of the library at another/);
    assert.ok(typecheck(ast).some((each) => /'abs' is a function of the program at one place/.test(each.message)));
  });

  it('when what is called is also read a function of', () =>
    refused('{f: fn(x ~> let a = x.g(1) in x(1))}', /'x' is called, and so is a field read of it/));
});

describe('The types are bounded inside a node too', () => {
  for (const last of [18, 26, 60]) {
    it(`records that name the one before twice, ${last} times`, () => {
      let source = 'let a0 = {x: fn(y ~> y)}';
      for (let i = 1; i <= last; i++) source += `, a${i} = {l: a${i - 1}, r: a${i - 1}}`;
      const started = Date.now();
      assert.throws(() => transform(parse(`${source}, id = fn(p ~> p) in id(a${last}).l.r.x(1)`)), /maxWorkPerNode/);
      assert.ok(Date.now() - started < 1000, `${Date.now() - started} ms`);
    });
  }
});

describe('What a host gives to the function a program answers is not called', () => {
  it('nor a member of it', () => {
    refused(`fn(r ~> r.go('x'))`);
    refused('fn(g ~> g(1))');
    refused('fn(xs, g ~> map(xs, g))');
    refused('fn(x ~> fn(g ~> g(x)))');
    refused('let apply = fn(g ~> g(1)) in apply');
    refused(`if 1 < 2 then fn(r ~> r.go('x')) else fn(r ~> 1)`);
  });
  it('and data still is given', () => {
    const add = compile<(input: null) => (x: number) => (y: number) => number>('fn(x ~> fn(y ~> x + y))')(null);
    assert.strictEqual(add(1)(2), 3);
    const total = compile<(input: null) => (o: object) => number>('fn(o ~> o.a.b + 1)')(null);
    assert.strictEqual(total({ a: { b: 1 } }), 2);
  });
});
