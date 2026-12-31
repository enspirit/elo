#!/usr/bin/env node
/*
 * Acceptance: what Elo reads of an object of the host.
 *
 * This is the contract of web/src/pages/host-objects.astro, and is kept for as
 * long as 2.x is: a host builds on it, so a line here changes in a major
 * version only.
 *
 * - Every field read is one call of dig(value, name). The default one reads
 *   plain data: an own property in JavaScript, a key of a Hash in Ruby and of
 *   a dict in Python. An untrusted program reaches nothing else.
 * - Another dig is chosen with --dig: attributes, the ready-made one, which
 *   must answer as its code on the page does, or given, the one of the host,
 *   handed in the context of each call and asked for every field read only.
 * - The code the page shows is the code run here: its default dig, installed
 *   as a custom one, answers what no dig installed answers.
 */
'use strict';

const { spawnSync, execFileSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..', '..');
const eloc = path.join(root, 'bin/eloc');
const compile = (target, source, flags) => execFileSync('node', [eloc, '-t', target, ...flags, '-e', source], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const pythonPrelude = execFileSync('node', [eloc, '--prelude-only', '-t', 'python'], { encoding: 'utf8' });

const page = readFileSync(path.join(root, 'web/src/pages/host-objects.astro'), 'utf8');
const shown = (name) => {
  const found = page.match(new RegExp(`data-example="${name}">([\\s\\S]*?)</pre>`));
  if (!found) throw new Error(`The page has no example ${name}`);
  return found[1].replace(/&#123;/g, '{').replace(/&#125;/g, '}').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
};

// What is given as context, per target: nothing, the default dig of the page,
// the one the package exports, the ready-made one (nothing given: the compiler
// writes it), its code as the page shows it, and one that logs.
const DIGS = {
  js: {
    none: ['', ''],
    default: [shown('js-default'), ', { dig }'],
    exported: ['', `, { dig: require(${JSON.stringify(root)}).dig }`],
    attributes: ['', ''],
    shown: [shown('js-attributes'), ', { dig }'],
    logged: ['', ', { dig: (value, name) => { reads.push(name); return value[name]; } }'],
    missing: ['', ''],
  },
  ruby: {
    none: ['', ''],
    default: [shown('ruby-default'), ', dig: dig'],
    attributes: ['', ''],
    shown: [shown('ruby-default').replace('dig = ', 'default = ') + '\n' + shown('ruby-attributes'), ', dig: dig'],
    logged: ['', ', dig: ->(value, name) { $reads << name.to_s; value.is_a?(Hash) ? value[name] : nil }'],
    missing: ['', ''],
  },
  python: {
    none: ['', ''],
    default: [shown('python-default'), ", {'dig': dig}"],
    attributes: ['', ''],
    shown: [shown('python-attributes'), ", {'dig': dig}"],
    logged: ["def logged(value, name):\n    reads.append(name)\n    return value.get(name) if isinstance(value, dict) else None", ", {'dig': logged}"],
    missing: ['', ''],
  },
};

const CLASSES = {
  js: `
    let reads = [];
    class Item { constructor() { this.id = 7; } get price() { return 12; } get next() { return new Leaf(); } go() { return 'g'; } }
    class Leaf { get price() { return 30; } }
    class Own { constructor() { this.price = 12; } }
    const own = {}; Object.defineProperty(own, 'price', { get: () => 12, enumerable: true });`,
  ruby: `
    $reads = []
    Item = Struct.new(:price, :next)
    class Sub < Hash; end
    class Meth; def price; 12; end; def [](k); 12; end; end
    class Record; def has_attribute?(k); k == :price; end; def [](k); k == :price ? 12 : raise('no'); end; def secret; 1; end; end`,
  python: `
reads = []
class Leaf:
    price = 30
class Item:
    def __init__(self): self.id = 7
    @property
    def price(self): return 12
    @property
    def next(self): return Leaf()
    def go(self): return 'g'
class Sub(dict): pass
class Getitem:
    price = 12
    def __getitem__(self, k): return 12`,
};

const RUN = {
  js: (code, input, dig) => ['node', ['-e', `const { DateTime, Duration, Interval } = require('luxon'); ${CLASSES.js}\n${dig[0]}
    try { console.log(JSON.stringify((${code})(${input}${dig[1]})) + ' reads=' + reads.join()) } catch (e) { console.log((e.name === 'Error' ? 'refused: ' : 'HOST ERROR ' + e.name + ': ') + e.message) }`]],
  ruby: (code, input, dig) => ['ruby', ['-W0', '-ractive_support/all', '-rostruct', '-rjson', '-e', `${CLASSES.ruby}\n${dig[0]}
    begin; puts((${code}).call(${input}${dig[1]}).to_json + ' reads=' + $reads.join(',')); rescue StandardError => e; puts((e.class.name =~ /^(StandardError|RuntimeError)$/ ? 'refused: ' : 'HOST ERROR ' + e.class.name + ': ') + e.message); end`]],
  python: (code, input, dig) => ['python3', ['-c', `${pythonPrelude}
import json
${CLASSES.python}
${dig[0]}
try: print(json.dumps((${code})(${input}${dig[1]}), separators=(',', ':')) + ' reads=' + ','.join(reads))
except (EloFailure, ValueError) as e: print('refused: ' + str(e))
except Exception as e: print('HOST ERROR ' + type(e).__name__ + ': ' + str(e))`]],
};

const of = (js, ruby, python) => ({ js, ruby, python });
const DATA = of("{ price: 12, l: [1], s: 'a', o: { price: 30 } }", "{ price: 12, l: [1], s: 'a', o: { price: 30 } }", "{'price': 12, 'l': [1], 's': 'a', 'o': {'price': 30}}");
const ITEM = of('new Item()', "Item.new(12, Item.new(30, nil))", 'Item()');
const NULLS = /^\[null(,null)*\] /m;

// What plain data answers, and what the default dig does not read: the tables
// of the page. Run with no dig, and with the default one installed.
const DEFAULT = [
  ['a field of plain data', '_.price + 1', DATA, /^13 /m],
  ['a field of a field, and fetch in its four forms', "[_.o.price, fetch(_, .o.price), fetch(_, 'price'), fetch(_, split('o/price', '/')), fetch(_, {p: .price}).p]", DATA, /^\[30,30,12,30,12\] /m],
  ['a field in a lambda, and sortBy a path', "[(let f = fn( x ~> x.price ) in f(_)), length(sortBy([_, _.o], .price))]", DATA, /^\[12,2\] /m],
  ['a schema, open and closed', '[(let T = {price: Int, ...} in (_ |> T)).price, (let U = {price: Int} in (_.o |> U)).price]', DATA, /^\[12,30\] /m],
  ['a closed schema refuses the other fields', 'let T = {price: Int} in (_ |> T)', DATA, /^refused: \.[los]: unexpected attribute$/m],
  ['a field that is missing', 'let T = {nope: Int, ...} in (_ |> T)', DATA, /^refused: \.nope: expected Int, got Null$/m],
  ['a declared input', '_.price + 1', of('{ price: 12 }', '{ price: 12 }', "{'price': 12}"), /^13 /m, ['--input-type', '{price: Int}']],
  ['a field of null, of a list, of a text, of a number', "[_.nope.price, _.l.length, _.s.length, _.price.x, fetch(_, .l.length)]", DATA, NULLS],
  ['what every object of the host has', "[_.toString, _.valueOf, _.class, _.send, fetch(_, split('constructor', '/')), fetch(_, split('__proto__', '/')), fetch(_, split('__class__', '/'))]", DATA, NULLS],
  // JavaScript
  ['an instance that sets the field, and a getter of its own', '[_.a.price, _.b.price]', of('{ a: new Own(), b: own }'), /^\[12,12\] /m],
  ['a Proxy around data', '_.price', of('new Proxy({ price: 12 }, {})'), /^12 /m],
  ['a getter of the class, and its method', '[_.price, _.next, _.go]', of('new Item()'), NULLS],
  ['an own property beside them', '_.id', of('new Item()'), /^7 /m],
  ['an object made from a record', '_.price', of('Object.create({ price: 12 })'), /^null /m],
  ['a date of luxon', '[_.d.year, _.d.isValid]', of('{ d: DateTime.utc(2024, 3, 1) }'), NULLS],
  // Ruby
  ['a subclass of Hash', '_.price', of(undefined, 'Sub.new.merge!(price: 12)'), /^12 /m],
  ['a Method held as a field is not called', '[_.m.x, _.s.m.x, fetch(_, .m.x), fetch(_, .s.m.x)]', of(undefined, '{ m: method(:raise), s: Struct.new(:m).new(method(:raise)) }'), NULLS],
  ['a Hash with text keys is refused', '_.price', of(undefined, "{ 'price' => 12 }"), /^refused: expected a record whose keys are symbols/m],
  ['a Struct, an OpenStruct, an object with [] and a method', '[_.a.price, _.b.price, _.c.price]', of(undefined, '{ a: Item.new(12, nil), b: OpenStruct.new(price: 12), c: Meth.new }'), NULLS],
  // Python
  ['a subclass of dict', '_.price', of(undefined, undefined, "Sub({'price': 12})"), /^12 /m],
  ['an object with an attribute, and one with __getitem__', '[_.a.price, _.b.price]', of(undefined, undefined, "{'a': Item(), 'b': Getitem()}"), NULLS],
];

// The open dig of the page, on the objects it is written for.
const OPEN = [
  ['what an object inherits or holds', '_.price + 1', ITEM, /^13 /m],
  ['a field of a field, and fetch in its four forms', "[_.next.price, fetch(_, .next.price), fetch(_, 'price'), fetch(_, split('next/price', '/')), fetch(_, {p: .price}).p]", ITEM, /^\[30,30,12,30,12\] /m],
  ['in a lambda, and sortBy a path', "[(let f = fn( x ~> x.price ) in f(_)), length(sortBy([_, _.next], .price))]", ITEM, /^\[12,2\] /m],
  ['a schema reads what it names of an object, and looks for nothing else', 'let T = {price: Int} in (_ |> T)', ITEM, /^\{"price":12\} /m],
  ['a schema inside a schema', 'let T = {price: Int, next: {price: Int}} in (_ |> T).next.price', ITEM, /^30 /m],
  ['a Method held as a field is not called, as Method#[] would', '[_.m.x, _.s.m.x, fetch(_, .m.x), fetch(_, .s.m.x)]', of(undefined, '{ m: method(:raise), s: Struct.new(:m).new(method(:raise)) }'), NULLS],
  ['a Hash with text keys is still refused', '_.price', of(undefined, "{ 'price' => 12 }"), /^refused: expected a record whose keys are symbols/m],
  ['a record that says which attributes it has', '[_.price, _.secret, _.nope]', of(undefined, 'Record.new'), /^\[12,null,null\] /m],
  ['no way to the prototype or to a private name', "[fetch(_, split('__proto__', '/')), fetch(_, split('constructor', '/')), fetch(_, split('__class__', '/')), fetch(_, split('__dict__', '/'))]", of('new Item()', undefined, 'Item()'), NULLS],
  ['a field that is missing', 'let T = {nope: Int} in (_ |> T)', ITEM, /^refused: \.nope: expected Int, got Null$/m],
  ['a declared input', '_.price + 1', ITEM, /^13 /m, ['--input-type', '{price: Int}']],
  ['a declared and trusted input', '_.price + 1', ITEM, /^13 /m, ['--input-type', '{price: Int}', '--trust-input']],
  ['a name the object does not have', '[_.nope, _.nope.price]', ITEM, NULLS],
  ['a method is no value', '_.go', of('new Item()', undefined, 'Item()'), /^null /m],
  ['a member that is not a field', '[_.class, _.send, _.to_s]', of(undefined, 'Item.new(12, nil)'), NULLS],
  ['an OpenStruct', '[_.price, _.nope]', of(undefined, 'OpenStruct.new(price: 12)'), /^\[12,null\] /m],
  ['plain data is read as it was', '[_.price, _.o.price, _.nope]', DATA, /^\[12,30,null\] /m],
  ['a closed schema still refuses the other fields of plain data', 'let T = {price: Int} in (_ |> T)', DATA, /^refused: \.[los]: unexpected attribute$/m],
  ['a whole record is not asked of dig', '_ == _ and length(unique([_.o, _.o])) == 1', DATA, /^true /m],
];

// A dig that logs: asked once per field read, never about null.
const LOGGED = [
  ['asked once for each field read', '[_.a.b, fetch(_, .c.d), _.e]', of('{ a: { b: 1 }, c: { d: 2 } }', '{ a: { b: 1 }, c: { d: 2 } }', "{'a': {'b': 1}, 'c': {'d': 2}}"), /^\[1,2,null\] reads=a,b,c,d,e$/m],
  ['not asked for an index: a number in a path and at read a list', '[fetch(_, .items.0.price), at(_.items, 0).price, fetch(_, .0)]', of('{ items: [{ price: 12 }] }', '{ items: [{ price: 12 }] }', "{'items': [{'price': 12}]}"), /^\[12,12,null\] reads=items,price,items,price$/m],
  ['never asked about null', '[_.a.b.c, fetch(_, .x.y)]', of('{ a: {} }', '{ a: {} }', "{'a': {}}"), /^\[null,null\] reads=a,b,x$/m],
  ['asked for the fields a schema names, and for the one read of its answer', 'let T = {p: Int, q: Int} in (_ |> T).p', of('{ p: 1, q: 2 }', '{ p: 1, q: 2 }', "{'p': 1, 'q': 2}"), /^1 reads=p,q,p$/m],
  ['an error of the dig reaches the host', '_.price', of('{ get price() { throw new TypeError("mine"); } }', "Hash.new { |h, k| raise TypeError, 'mine' }", "type('D', (dict,), {'get': lambda s, k: [][1]})()"), /^HOST ERROR (TypeError|IndexError): .*(mine|range)/m],
];

const MISSING = [
  ['a program compiled for a given dig says so when none is given', '_.price', of('{ price: 12 }', '{ price: 12 }', "{'price': 12}"), /^(refused|HOST ERROR (TypeError|ArgumentError)): This program was compiled with dig 'given'/m],
  ['and reads nothing, so needs none', '1 + 1', of('null', 'nil', 'None'), /^2 /m],
];

const SUITES = [
  ['none', [], DEFAULT], ['default', ['--dig', 'given'], DEFAULT], ['exported', ['--dig', 'given'], DEFAULT],
  ['attributes', ['--dig', 'attributes'], OPEN], ['shown', ['--dig', 'given'], OPEN], ['logged', ['--dig', 'given'], LOGGED],
  ['missing', ['--dig', 'given'], MISSING],
];

let failures = 0;
let checks = 0;
for (const [target, command] of Object.entries(RUN)) {
  for (const [dig, digFlags, cases] of SUITES) {
    if (DIGS[target][dig] === undefined) continue;
    for (const [name, source, inputs, wanted, flags = []] of cases) {
      if (inputs[target] === undefined) continue;
      checks++;
      let out;
      try {
        const [cmd, args] = command(compile(target, source, [...flags, ...digFlags]), inputs[target], DIGS[target][dig]);
        const run = spawnSync(cmd, args, { cwd: root, encoding: 'utf8', timeout: 30000 });
        if (run.error && run.error.code === 'ENOENT') { console.log(`  - ${target}: not installed, skipped`); break; }
        out = (run.stdout || '') + (run.stderr || '').slice(0, 300);
      } catch (e) {
        out = 'does not compile: ' + String(e.stderr || e.message).slice(0, 200);
      }
      if (wanted.test(out)) {
        console.log(`  ✓ ${target}, dig ${dig}: ${name}`);
      } else {
        failures++;
        console.log(`  ✗ ${target}, dig ${dig}: ${name}\n      got: ${out.trim().slice(0, 200)}`);
      }
    }
  }
}
console.log(failures === 0 ? `\nHost objects: all ${checks} pass` : `\nHost objects: ${failures} of ${checks} failed`);
process.exit(failures === 0 ? 0 : 1);
