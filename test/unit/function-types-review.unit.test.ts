import { describe, it } from 'node:test';
import assert from 'node:assert';
import { parse } from '../../src/parser';
import { transform } from '../../src/transform';
import { typecheck } from '../../src/typecheck';
import { compile } from '../../src/compile';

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

describe('Every refusal says why', () => {
  it('when what is called is also read a function of', () =>
    refused('{f: fn(x ~> let a = x.g(1) in x(1))}', /'x' is called, and so is a field read of it/));
});

describe('The types are bounded inside a node too', () => {
  for (const last of [18, 26, 60]) {
    it(`records that name the one before twice, ${last} times`, () => {
      let source = 'let a0 = {x: fn(y ~> y)}';
      for (let i = 1; i <= last; i++) source += `, a${i} = {l: a${i - 1}, r: a${i - 1}}`;
      const started = Date.now();
      assert.throws(() => transform(parse(`${source}, id = fn(p ~> p) in id(a${last})`)), /maxWorkPerNode/);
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
