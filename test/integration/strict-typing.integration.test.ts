import { describe, it } from 'node:test';
import assert from 'node:assert';
import { parse, parseTypeExpr } from '../../src/parser';
import { typecheck, typecheckWithType, typecheckWithAnnotations } from '../../src/typecheck';
import { describeType } from '../../src/types';
import { compileToJavaScript } from '../../src/compilers/javascript';
import { DateTime, Duration, Interval } from 'luxon';

/**
 * What strict typing says of a program whose input type is declared: it takes
 * the ones that are right, and refuses the ones that can fail.
 *
 * What it accepts is also run, on inputs of that type chosen for what a
 * formula forgets (nulls, empty lists): an accepted program that fails there
 * is the promise of strict typing broken.
 */
const INPUT = `{
  ref: String, total: Float, qty: Int, paid: Bool, day: Date, at: Datetime,
  due: ?Date, discount: ?Float, note: ?String, code: Int|String,
  customer: { name: String, email: ?String },
  lines: [{ sku: String, price: Float, qty: Int, tag: ?String }],
  tags: [String]
}`.replace(/:\s*\?/g, ' :? ');
const inputType = parseTypeExpr(INPUT);

const codes = (source: string) =>
  [...new Set(typecheck(parse(source), { inputType, strict: true }).map((d) => d.code))];
const typeOf = (source: string) =>
  describeType(typecheckWithType(parse(source), { inputType, strict: true }).type);

const date = (text: string) => DateTime.fromISO(text, { zone: 'utc' });
const FULL = {
  ref: 'A-1', total: 12.5, qty: 2, paid: true, day: date('2026-01-05'), at: date('2026-01-05T10:00:00'),
  due: date('2026-02-01'), discount: 0.1, note: 'hi', code: 7,
  customer: { name: 'Ann', email: 'a@b.c' },
  lines: [{ sku: 'x', price: 2.5, qty: 2, tag: 't' }, { sku: 'y', price: 1, qty: 1, tag: null }],
  tags: ['a', 'b'],
};
const INPUTS = [
  FULL,
  { ...FULL, ref: '', due: null, discount: null, note: null, code: 'z', customer: { name: '' }, lines: [], tags: [] },
];

function accepts(sources: string[]): void {
  for (const source of sources) {
    it(`accepts ${source}`, () => {
      assert.deepStrictEqual(codes(source), []);
      // With the types it found and without, on every input: no failure, one answer.
      const ast = parse(source);
      const { types } = typecheckWithAnnotations(ast, { inputType, strict: true });
      const [plain, typed] = [compileToJavaScript(ast), compileToJavaScript(ast, { types })].map(
        (code) => new Function('DateTime', 'Duration', 'Interval', `return ${code}`)(DateTime, Duration, Interval)
      );
      for (const input of INPUTS) assert.deepStrictEqual(typed(input), plain(input));
    });
  }
}
function refuses(programs: [string, string][]): void {
  for (const [source, code] of programs) {
    it(`refuses ${source}`, () => assert.deepStrictEqual(codes(source), [code]));
  }
}

describe('Strict typing - a function is checked with the arguments of its calls', () => {
  accepts([
    'let vat = fn(x ~> x * 1.21) in vat(_.total)',
    'let vat = fn(x, r ~> x * (1 + r)) in vat(_.total, 0.21) + vat(5, 0.06)',
    'let line = fn(l ~> l.price * l.qty) in sum(map(_.lines, line))',
    'let line = fn(l ~> l.price * l.qty) in sum(map(_.lines, fn(l ~> line(l))))',
    'let id = fn(x ~> x) in id(_.total) * length(id(_.ref))',
    'let add = fn(a, l ~> a + l.price) in reduce(_.lines, 0, add) * 2',
    'let o = { f: fn(x ~> x + 1) } in o.f(1)',
    'let k = 2 in let f = fn(x ~> x * k) in let k = _.ref in f(3) + 1',
    'let g = fn(x ~> x + 1) in let f = fn(y ~> g(y)) in let g = 3 in f(g)',
  ]);
  refuses([
    ['let id = fn(x ~> x) in id(_.tags) + 1', 'operator-type-mismatch'],
    ['let f = fn(x ~> upper(x)) in f(_.qty)', 'no-matching-signature'],
    // Two functions of one shape are two functions.
    ['let f = if _.paid then fn(x ~> x) else fn(x ~> upper(x)) in f(1)', 'no-matching-signature'],
    ['let k = 1 in let f = fn(x ~> x + k) in f(_.ref)', 'operator-type-mismatch'],
    // Wrong whatever it is given, and never called.
    ['let f = fn(x ~> upper(1)) in 2', 'no-matching-signature'],
    // Handed to the host, which may call it with anything.
    ['fn(x ~> x + 1)', 'unresolved-any'],
    ['{ f: fn(x ~> x + 1) }', 'unresolved-any'],
  ]);

  it('says once what is wrong in a function called many times', () => {
    const found = typecheck(
      parse('let f = fn(x ~> upper(1)) in f(1) + f(2.0) + f(3)', { locations: true }),
      { inputType, strict: true }
    );
    assert.strictEqual(found.filter((d) => d.code === 'no-matching-signature').length, 1);
  });

  it('gives the compiler no type for a value that has several', () => {
    const ast = parse('let id = fn(x ~> x) in id(1) + length(id(_.ref))');
    const { types, diagnostics } = typecheckWithAnnotations(ast, { inputType, strict: true });
    assert.deepStrictEqual(diagnostics, []);
    const kinds = [...types].filter(([e]) => e.type === 'variable' && e.name === 'x');
    assert.deepStrictEqual(kinds, []);
  });

  it('takes a chain of functions each calling the one before twice', () => {
    let source = 'let f0 = fn(x ~> x + 1)';
    for (let i = 1; i <= 60; i++) source += `, f${i} = fn(x ~> f${i - 1}(x) + f${i - 1}(x))`;
    assert.deepStrictEqual(codes(`${source} in f60(_.qty)`), []);
  });

  it('refuses in bounded work functions called with ever new types', () => {
    let source = 'let f0 = fn(x ~> x)';
    for (let i = 1; i <= 40; i++) source += `, f${i} = fn(x ~> [f${i - 1}([x, 1]), f${i - 1}({ a: x })])`;
    const started = Date.now();
    assert.throws(() => codes(`${source} in f40(_.qty)`), /too much work/);
    assert.ok(Date.now() - started < 5000);
  });
});

describe('Strict typing - the branches of a choice keep their types', () => {
  accepts([
    '(if _.paid then _.total else 0) * 2',
    '_.total * (1 - (_.discount | 0))',
    'if _.paid then _.total else fail(\'unpaid\')',
    '(if _.paid then _.total else fail(\'unpaid\')) * 2',
  ]);
  refuses([
    ["(if _.paid then _.total else 'n/a') - 2", 'operator-type-mismatch'],
    ['(if _.paid then _.total else null) * 2', 'nullable-misuse'],
    ['(_.discount | _.discount) * 2', 'nullable-misuse'],
  ]);
  it('names both types', () => {
    assert.strictEqual(typeOf('if _.paid then _.total else 0'), 'Float|Int');
    assert.strictEqual(typeOf('_.discount | null'), 'Float|Null');
  });
});

describe('Strict typing - paths and merged objects keep their fields', () => {
  accepts([
    'fetch(_, .total) * 2',
    "fetch(_, .customer.name) + '!'",
    "fetch(_, 'ref') + '!'",
    'fetch(_, { t: .total }).t * 2',
    '(fetch(_, .lines.0.price) | 0.0) * 2',
    'patch(_, .total, 3).total * 2',
    'patch(_, .customer.name, 3).customer.name * 2',
    'merge(_.customer, { rank: 1 }).rank + 1',
    "merge({ a: 1 }, { b: _.qty }).b * 2",
    'isNull(merge({ a: 1 }, { b: 2 }).c)',
  ]);
  refuses([
    ['fetch(_, .totl)', 'unknown-field'],
    ["fetch(_, 'totl')", 'unknown-field'],
    ['fetch(_, .discount) * 2', 'nullable-misuse'],
    ['fetch(_, .lines.0.price) * 2', 'nullable-misuse'],
    ['fetch(_, if _.paid then .total else .ref) - 2', 'operator-type-mismatch'],
    ['patch(_, .total, _.ref).total - 2', 'operator-type-mismatch'],
    ['merge(_.customer, _.customer).rank', 'unknown-field'],
    ["merge({ a: 1 }, { a: 'x' }).a + 1", 'operator-type-mismatch'],
  ]);
});

describe('Strict typing - a result that can be null says so', () => {
  accepts([
    "(first(_.tags) | '') + '!'",
    'let l = first(_.lines) in if isNull(l) then 0 else l.price * 2',
    '(max(map(_.lines, fn(l ~> l.price))) | 0.0) * 2',
    "(indexOf(_.ref, '-') | 0) + 1",
    "(extract(_.ref, '{{a}}-{{b}}').b | '') + '!'",
    "map(split(_.ref, '-'), fn(p ~> upper(p)))",
    'sum(map(_.lines, fn(l ~> l.price * l.qty))) * 1.21',
    'max(_.qty, 3) + 1',
  ]);
  refuses([
    ["first(_.tags) + '!'", 'nullable-misuse'],
    ["last(_.tags) + '!'", 'nullable-misuse'],
    ["at(_.tags, 0) + '!'", 'nullable-misuse'],
    ["find(_.tags, fn(t ~> t == 'a')) + '!'", 'nullable-misuse'],
    ["indexOf(_.ref, '-') + 1", 'nullable-misuse'],
    ["extract(_.ref, '{{a}}-{{b}}').b + '!'", 'nullable-misuse'],
    ["extract(_.ref, '{{a}}-{{b}}').c", 'unknown-field'],
    ['avg(map(_.lines, fn(l ~> l.price))) * 2', 'nullable-misuse'],
    ['max(map(_.lines, fn(l ~> l.price))) * 2', 'nullable-misuse'],
    ['min(map(_.lines, fn(l ~> l.price))) * 2', 'nullable-misuse'],
    ['first(_.lines).price * 2', 'nullable-misuse'],
  ]);
  it('reads a field of a value that may be null as one that may be null', () => {
    assert.strictEqual(typeOf('first(_.lines).price'), 'Float|Null');
  });
});

describe('Strict typing - comparisons, conditions and list elements', () => {
  accepts([
    '_.day < TODAY', '_.day < _.at', '_.total > _.qty', "_.ref < 'b'", '_.paid && _.qty > 1',
    'sort(_.tags)', 'sortBy(_.lines, fn(l ~> l.price))', 'sortBy(_.lines, .price)',
    "join(_.tags, ', ')", 'filter(_.lines, fn(l ~> l.qty > 1))',
  ]);
  refuses([
    ['_.day < 5', 'operator-type-mismatch'],
    ['_.ref < 3', 'operator-type-mismatch'],
    ['_.paid < true', 'operator-type-mismatch'],
    ['_.due > _.day', 'nullable-misuse'],
    ['_.paid && _.note', 'non-bool-condition'],
    ["_.paid || 'x'", 'non-bool-condition'],
    ['sum(_.tags)', 'no-matching-signature'],
    ['max(map(_.lines, fn(l ~> l.tag)))', 'no-matching-signature'],
    ['filter(_.lines, fn(l ~> l.sku))', 'no-matching-signature'],
    ['any(_.lines, fn(l ~> l.sku))', 'no-matching-signature'],
    ['sortBy(_.lines, fn(l ~> l.tag))', 'no-matching-signature'],
    ['sort(_.lines)', 'no-matching-signature'],
    ["join(_.lines, ', ')", 'no-matching-signature'],
  ]);
});

describe('Strict typing - what a null test establishes', () => {
  accepts([
    "if !isNull(_.note) then upper(_.note) else ''",
    "if !isNotNull(_.note) then '' else upper(_.note)",
    'isNotNull(_.due) && _.due > _.day',
    'isNull(_.due) || _.due > _.day',
    "if isNull(_.note) || isNull(_.due) then '' else upper(_.note)",
    'map(filter(_.lines, fn(l ~> isNotNull(l.tag))), fn(l ~> l.sku))',
    "map(filter(map(_.lines, fn(l ~> l.tag)), fn(t ~> isNotNull(t))), fn(t ~> upper(t)))",
    'if isNotNull(_.due) then (let f = fn(d ~> d < _.due) in f(_.day)) else false',
  ]);
  refuses([
    ["if isNull(_.note) && isNull(_.due) then '' else upper(_.note)", 'nullable-misuse'],
    ["if !isNull(_.note) then '' else upper(_.note)", 'nullable-misuse'],
    ['isNull(_.due) && _.due > _.day', 'nullable-misuse'],
    ['isNotNull(_.due) || _.due > _.day', 'nullable-misuse'],
    // The name that was tested is not the name that is read.
    ["let k = { note: 'a' } in if isNotNull(k.note) then (let k = _ in upper(k.note)) else ''", 'nullable-misuse'],
    ["let n = 'a' in if isNotNull(n) then map(_.lines, fn(n ~> upper(n.tag))) else []", 'nullable-misuse'],
    ["let n = 'a' in if isNotNull(n) then (let n = _.note in upper(n)) else ''", 'nullable-misuse'],
  ]);
});

describe('Strict typing - an empty list is a list of any type', () => {
  accepts([
    'map(reduce(_.lines, [], fn(acc, l ~> acc + [{at: l.price}])), fn(s ~> s.at + 1))',
    'map(reduce(_.lines, {seen: []}, fn(acc, l ~> {seen: flat([acc.seen, [{at: l.price}]])})).seen, fn(s ~> s.at + 1))',
    `reduce(_.lines, {n: 0, seen: []}, fn(acc, l ~>
       let at = reduce(acc.seen, 0, fn(at, s ~> if s.sku == l.sku then s.at else at))
       in {n: acc.n + 1, seen: if at == 0 then acc.seen + [{sku: l.sku, at: acc.n + 1}] else acc.seen})).n`,
    `let rows = [{code: 'a', shapes: ['x', 'y']}], none = {code: '', shapes: []},
       row = reduce(rows, none, fn(found, r ~> if r.code == _.ref then r else found))
     in any(row.shapes, fn(s ~> length(s) > 1))`,
    "map(if _.paid then _.tags else [], fn(t ~> upper(t)))", "map(flat([[], _.tags]), fn(t ~> upper(t)))",
    'map([] + _.lines, fn(l ~> l.price + 1))', 'map(_.lines + _.lines, fn(l ~> l.price + 1))',
    'map([], fn(x ~> x.a + 1))', "filter([], fn(x ~> x.a > 1 && !x.b))", "if any([], fn(x ~> x.a)) then 1 else 2",
    'sum([]) + 1', 'sum([], 1.5) + 1', 'length([]) + 1', "join([], ',') + '!'", '(first([]) | 1) + 1', '(max([]) | 1) + 1',
    'sort([])', 'reverse([]) + [1]', 'flat([])', 'flat([[]])', 'reduce([], 1, fn(a, x ~> a + x)) + 1',
    'let f = fn(xs ~> sum(map(xs, fn(x ~> x.price)))) in f([]) + f(_.lines)',
  ]);
  refuses([
    ["map(reduce(_.lines, [], fn(acc, l ~> acc + [l.sku])), fn(s ~> s * 1.5))", 'operator-type-mismatch'],
    ["map(if _.paid then _.tags else [], fn(t ~> t + 1))", 'operator-type-mismatch'],
    ['let f = fn(xs ~> map(xs, fn(x ~> x + 1))) in [f([]), f(_.tags)]', 'operator-type-mismatch'],
    ['[] + 1', 'operator-type-mismatch'],
    ["map([_.at] + ['a'], fn(x ~> upper(x)))", 'no-matching-signature'],
  ]);
  it('and says so', () => {
    assert.strictEqual(typeOf('[]'), '[]');
    assert.strictEqual(typeOf('[_.tags, []]'), '[[String]]');
    assert.strictEqual(typeOf('if _.paid then {a: [], b: 1} else {a: [1], b: 1}'), '{ a: [], b: Int, ...: Any }|{ a: [Int], b: Int, ...: Any }');
  });
});

describe('Strict typing - it is not silent about what it does not know', () => {
  refuses([
    ['_.lines.price', 'invalid-member-access'],
    ['deepMerge(_.customer, { a: 1 }).a + 1', 'unresolved-any'],
    ['first([]) + 1', 'operator-type-mismatch'],
  ]);
  it('refuses a field of a value of unknown shape', () => {
    assert.deepStrictEqual(
      typecheck(parse('_.d.x + 1'), { inputType: parseTypeExpr('{ d: Data }'), strict: true }).map((d) => d.code)[0],
      'unresolved-any'
    );
  });
  it('refuses a call on more unions than it follows', () => {
    const wide = parseTypeExpr('{ a: Int|Float|String|Bool }');
    const [found] = typecheck(parse('replace(_.a, _.a, _.a)'), { inputType: wide, strict: true });
    assert.strictEqual(found.code, 'unresolved-any');
  });
});
