import { describe, it } from 'node:test';
import assert from 'node:assert';
import { Expr } from '../../src/ast';
import { parse } from '../../src/parser';
import { readFunctions } from '../../src/functions';

/**
 * Programs nobody wrote, against two readings that share nothing with the
 * inference: the program is run, with fuel; and what may flow into a call is
 * followed with every `let` written out, no copy and no order. What the
 * inference accepts must do neither of what it promises: call what is not a
 * function of the program, or loop.
 *
 * They are changes to the programs below, each of which has some feature a
 * hole came through. Add the program of a new hole here. The numbers are drawn
 * from a fixed seed, so a failure is the same on every run.
 */
const PROGRAMS = [
  `let r = fn(p ~> if true then {f: fn(x ~> p(x))} else {f: fn(h ~> h(1))}),
     app = fn(v, w ~> r(fn(h ~> h(1)(w))).f(fn(y ~> v))) in app(_.f, 1)`,
  `let g = fn(h, w, p ~> let u = p.f(1), v = h(p), n = w({f: 5}),
     k = if true then fn(q ~> h(q)) else fn(q ~> w(q)) in u) in g(fn(x ~> 1), fn(x ~> 1), {f: _.f})`,
  'fn(k ~> k)(fn(x, h ~> let a = h({g: fn(y ~> y), x: x}), b = h(x) in a))(_.f, fn(o ~> o.g(1)))',
  `let o = {f: fn(x ~> x)}, u = {f: fn(h ~> let c = h(1) in h)},
     r = fn(k, q ~> let a = k(o), b = k(q) in if false then q else u) in r(fn(z ~> 1), o).f(_.f)`,
  'let o = {f: fn(x, y ~> x.f(y, x)), g: fn(x ~> x)} in o.f(o, o)',
  `let c = fn(p, q ~> if true then {f: p, g: q} else {f: fn(x ~> q(x)), g: fn(x ~> p(x))}),
     u = c(fn(x ~> x), fn(g ~> 1)) in u.f(u.g)(_.g)`,
  `let w = fn(g ~> map([g], g)), i = if false then fn(p, h ~> h(p)) else fn(p, h ~> p.f(h))
     in i({f: fn(k ~> k(1))}, fn(y ~> w))`,
  `let m = fn(s ~> let n = {f: fn(z ~> s(z)), g: s} in if true then n else {f: s, g: n.f})
     in m(fn(x ~> x)).g(m(fn(q ~> q(1))).f)(fn(x ~> _))`,
  `let o = {f: fn(x ~> x), g: {f: fn(x ~> x), g: 1}},
     r = fn(p ~> fn(q ~> let a = p(q), b = p(o) in {f: q, g: if true then q else o}))
     in r(fn(z ~> z.g.f(z.f)))(o).g.f(fn(x ~> x))`,
  // Not holes: what a list of functions is given to, and what it answers.
  'let w = fn(xs ~> map(xs, fn(g ~> g(xs)))), l = [fn(x ~> x), fn(x ~> 1)] in map(l, fn(g ~> g(w)))',
  `let l = [{f: fn(x ~> x), g: fn(h ~> h(1))}, {f: fn(x ~> 1), g: fn(h ~> 2)}],
     ap = fn(rs, v ~> map(filter(rs, fn(r ~> r.f(v))), fn(r ~> r.g(fn(y ~> v))))) in ap(l, _.f)`,
  `let add = fn(n ~> fn(x ~> n)), fs = map([1, add], fn(n ~> add(n))), one = find(fs, fn(f ~> f(1)))
     in reduce(fs, one, fn(a, f ~> f(a)))`,
];
const LIST_FUNCTIONS = ['map', 'filter', 'find', 'reduce'];

let state = 0;
/** A number below `n` (mulberry32). */
function draw(n: number): number {
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) % n;
}

const variable = (name: string): Expr => ({ type: 'variable', name });
const apply = (fn: Expr, arg: Expr): Expr => ({ type: 'apply', fn, args: [arg] });

/** A node of a program: where it stands, and the names it may use there. */
interface Slot { node: Expr; names: string[]; put(node: Expr): void }

function slotsOf(program: Expr, replace: (node: Expr) => void): Slot[] {
  const slots: Slot[] = [];
  const visit = (node: Expr, names: string[], put: (node: Expr) => void): void => {
    slots.push({ node, names, put });
    const each = (list: Expr[]) => list.forEach((part, i) => visit(part, names, (by) => { list[i] = by; }));
    switch (node.type) {
      case 'lambda':
        return visit(node.body, [...names, ...node.params], (by) => { node.body = by; });
      case 'apply':
        visit(node.fn, names, (by) => { node.fn = by; });
        return each(node.args);
      case 'function_call':
        return each(node.args);
      case 'array':
        return each(node.elements);
      case 'object':
        return node.properties.forEach((property) => visit(property.value, names, (by) => { property.value = by; }));
      case 'member_access':
        return visit(node.object, names, (by) => { node.object = by; });
      case 'if':
        visit(node.then, names, (by) => { node.then = by; });
        return visit(node.else, names, (by) => { node.else = by; });
      case 'let': {
        let within = names;
        for (const binding of node.bindings) {
          visit(binding.value, within, (by) => { binding.value = by; });
          within = [...within, binding.name];
        }
        return visit(node.body, within, (by) => { node.body = by; });
      }
    }
  };
  visit(program, [], replace);
  return slots;
}

function changed(program: Expr): Expr {
  let root = structuredClone(program);
  for (let times = 1 + draw(4); times > 0; times--) {
    const slots = slotsOf(root, (by) => { root = by; });
    const slot = slots[draw(slots.length)];
    const node = structuredClone(slot.node);
    const other = structuredClone(slots[draw(slots.length)].node);
    const field = () => 'fg'[draw(2)];
    const input: Expr = { type: 'member_access', object: variable('_'), property: 'f' };
    const name = () => draw(8) === 0 || slot.names.length === 0 ? input : variable(slot.names[draw(slot.names.length)]);
    const fresh = `n${draw(1e9)}`;
    const makes: Array<() => Expr> = [
      name, name,
      () => other,
      () => apply(node, name()),
      () => apply(name(), node),
      () => ({ type: 'lambda', params: [fresh], body: draw(2) ? node : apply(node, variable(fresh)) }),
      () => ({ type: 'if', condition: { type: 'literal', value: draw(2) === 0 }, then: node, else: draw(2) ? name() : other }),
      () => ({ type: 'member_access', object: draw(2) ? node : name(), property: field() }),
      () => ({ type: 'object', properties: [{ key: 'f', value: node }, { key: 'g', value: draw(2) ? name() : other }] }),
      () => ({
        type: 'let', bindings: [{ name: fresh, value: node }],
        body: draw(2) ? variable(fresh) : apply(variable(fresh), name()),
      }),
      () => (node.type === 'let' ? node.body : input),
      () => ({ type: 'array', elements: draw(2) ? [node] : [node, draw(2) ? name() : other] }),
      () => ({ type: 'function_call', name: LIST_FUNCTIONS[draw(3)], args: draw(2) ? [node, name()] : [name(), node] }),
      () => ({
        type: 'function_call', name: LIST_FUNCTIONS[draw(3)],
        args: [draw(2) ? name() : node, { type: 'lambda', params: [fresh], body: apply(variable(fresh), name()) }],
      }),
    ];
    slot.put(makes[draw(makes.length)]());
  }
  return root;
}

/** Whether every name is bound: a node may have been moved from under its `let`. */
function isClosed(program: Expr): boolean {
  return slotsOf(program, () => {}).every(({ node, names }) =>
    node.type === 'variable' ? node.name === '_' || names.includes(node.name)
      : node.type !== 'function_call' || LIST_FUNCTIONS.includes(node.name) || names.includes(node.name));
}

interface Env<T> { name: string; value: T; outer?: Env<T> }
function find<T>(env: Env<T> | undefined, name: string): T | undefined {
  for (; env !== undefined; env = env.outer) if (env.name === name) return env.value;
  return undefined;
}

class CallsHost extends Error {}
class Loops extends Error {}
/** What a program that promises nothing may do: call a number, map a record. */
class Fails extends Error {}

/** Runs a program whose input holds functions of the host. */
function run(program: Expr): void {
  type Fn = (...args: unknown[]) => unknown;
  const host: Fn = () => { throw new CallsHost(); };
  const input = { f: host, g: host };
  let fuel = 30_000;
  let deep = 0;
  const call = (fn: unknown, args: unknown[]): unknown => {
    if (typeof fn !== 'function') throw new Fails();
    if (--fuel < 0 || ++deep > 400) throw new Loops();
    try { return (fn as Fn)(...args); } finally { deep--; }
  };
  const value = (node: Expr, env?: Env<unknown>): unknown => {
    switch (node.type) {
      case 'literal': return node.value;
      case 'variable': return node.name === '_' ? input : find(env, node.name);
      case 'lambda': return (...args: unknown[]) => {
        if (args.length !== node.params.length) throw new Fails();
        return value(node.body, node.params.reduce((outer, name, i) => ({ name, value: args[i], outer }), env));
      };
      case 'apply': return call(value(node.fn, env), node.args.map((arg) => value(arg, env)));
      case 'function_call': {
        const args = node.args.map((arg) => value(arg, env));
        if (!LIST_FUNCTIONS.includes(node.name)) return call(find(env, node.name), args);
        const [list] = args;
        if (!Array.isArray(list)) throw new Fails();
        if (node.name === 'map') return list.map((each) => call(args[1], [each]));
        if (node.name === 'reduce') return list.reduce((so, each) => call(args[2], [so, each]), args[1]);
        const holds = (each: unknown) => ![null, false].includes(call(args[1], [each]) as null);
        return node.name === 'filter' ? list.filter(holds) : list.find(holds) ?? null;
      }
      case 'let': return value(node.body, node.bindings.reduce<Env<unknown> | undefined>(
        (outer, binding) => ({ name: binding.name, value: value(binding.value, outer), outer }), env));
      case 'object': return Object.fromEntries(node.properties.map((each) => [each.key, value(each.value, env)]));
      case 'array': return node.elements.map((each) => value(each, env));
      case 'member_access': {
        const of = value(node.object, env);
        if (of === null || typeof of !== 'object' || Array.isArray(of)) return null;
        return (of as Record<string, unknown>)[node.property] ?? null;
      }
      case 'if': return value(value(node.condition, env) ? node.then : node.else, env);
      default: throw new Error(node.type);
    }
  };
  value(program);
}

class CallsUnknown extends Error {}
class TooLarge extends Error {}
type Flow =
  | { is: 'any' }
  | { is: 'fn'; params: Flow[]; result: Flow }
  | { is: 'record'; fields: Map<string, Flow> }
  | { is: 'list'; of: Flow }
  | { is: 'unknown'; from: Flow[]; to: Flow[] };

/** Follows what may reach each call. If a program has types at all, nothing unknown does. */
function flows(program: Expr): void {
  const any: Flow = { is: 'any' };
  const unknown = (): Flow => ({ is: 'unknown', from: [], to: [] });
  const seen = new Map<Flow, Set<Flow>>();
  let steps = 0;
  const step = () => { if (++steps > 40_000) throw new TooLarge(); };
  const reaches = (given: Flow, taken: Flow): void => {
    const todo: Array<[Flow, Flow]> = [[given, taken]];
    for (let next = todo.pop(); next !== undefined; next = todo.pop()) {
      const [from, to] = next;
      if (from === to || to.is === 'any' || seen.get(from)?.has(to)) continue;
      step();
      if (!seen.has(from)) seen.set(from, new Set());
      seen.get(from)!.add(to);
      if (from.is === 'unknown') { from.to.push(to); for (const each of from.from) todo.push([each, to]); }
      if (to.is === 'unknown') { to.from.push(from); for (const each of to.to) todo.push([from, each]); }
      if (from.is === 'unknown' || to.is === 'unknown') continue;
      if (to.is === 'list') {
        todo.push([from.is === 'list' ? from.of : any, to.of]);
      } else if (to.is === 'record') {
        for (const [name, field] of to.fields) todo.push([(from.is === 'record' && from.fields.get(name)) || any, field]);
      } else {
        if (from.is !== 'fn' || from.params.length !== to.params.length) throw new CallsUnknown();
        from.params.forEach((param, i) => todo.push([to.params[i], param]));
        todo.push([from.result, to.result]);
      }
    }
  };
  // A name bound by `let` is read again wherever it is used.
  type Bound = Env<() => Flow> | undefined;
  const flow = (node: Expr, env: Bound): Flow => {
    step();
    const called = (fn: Flow, args: Expr[]): Flow => {
      const result = unknown();
      reaches(fn, { is: 'fn', params: args.map((arg) => flow(arg, env)), result });
      return result;
    };
    switch (node.type) {
      case 'variable': return find(env, node.name)?.() ?? any;
      case 'lambda': {
        const params = node.params.map(unknown);
        const within = node.params.reduce<Bound>((outer, name, i) => ({ name, value: () => params[i], outer }), env);
        return { is: 'fn', params, result: flow(node.body, within) };
      }
      case 'apply': return called(flow(node.fn, env), node.args);
      case 'function_call': {
        if (!LIST_FUNCTIONS.includes(node.name)) return called(flow(variable(node.name), env), node.args);
        const args = node.args.map((arg) => flow(arg, env));
        const of = unknown();
        reaches(args[0], { is: 'list', of });
        if (node.name === 'reduce') {
          reaches(args[2], { is: 'fn', params: [any, of], result: any });
          return any;
        }
        const result = unknown();
        reaches(args[1], { is: 'fn', params: [of], result });
        return node.name === 'find' ? of : { is: 'list', of: node.name === 'map' ? result : of };
      }
      case 'let': return flow(node.body, node.bindings.reduce<Bound>((outer, binding) => {
        flow(binding.value, outer);
        return { name: binding.name, value: () => flow(binding.value, outer), outer };
      }, env));
      case 'object': return { is: 'record', fields: new Map(node.properties.map((each) => [each.key, flow(each.value, env)])) };
      case 'array': {
        const of = unknown();
        for (const each of node.elements) reaches(flow(each, env), of);
        return { is: 'list', of };
      }
      case 'member_access': {
        const field = unknown();
        reaches(flow(node.object, env), { is: 'record', fields: new Map([[node.property, field]]) });
        return field;
      }
      case 'if': {
        const either = unknown();
        reaches(flow(node.then, env), either);
        reaches(flow(node.else, env), either);
        return either;
      }
      default: return any;
    }
  };
  flow(program, undefined);
}

describe('Random programs: what is accepted calls only its own functions, and ends', () => {
  it('whatever the change to a program a hole came through', () => {
    state = 322;
    const seeds = PROGRAMS.map((source) => parse(source));
    const pool = [...seeds];
    let accepted = 0;
    for (let count = 0; count < 30_000; count++) {
      const program = changed(pool[draw(pool.length)]);
      const text = JSON.stringify(program, (key, value) => (key === 'loc' ? undefined : value));
      if (text.length > 4_000 || !isClosed(program)) continue;
      if (draw(4) === 0) pool[pool.length < 2_000 ? pool.length : seeds.length + draw(2_000 - seeds.length)] = program;
      try {
        readFunctions(program);
      } catch (error) {
        assert.notStrictEqual((error as Error).message, '', `refused without a word: ${text}`);
        continue;
      }
      accepted++;
      for (const reading of [run, flows]) {
        try {
          reading(program);
        } catch (error) {
          // None of the programs above ends only after more steps than the fuel.
          if (error instanceof Fails || error instanceof TooLarge) continue;
          assert.fail(`accepted, and ${(error as Error).constructor.name}: ${text}`);
        }
      }
    }
    assert.ok(accepted > 300, `only ${accepted} programs were accepted: the check has gone blind`);
  });
});
