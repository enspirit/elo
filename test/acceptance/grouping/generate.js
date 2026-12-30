// Every operator inside every operator, on each side, as the constructors of
// each target write it and as the same tree fully parenthesised.
//
// A constructor decides the parentheses of its operands from how tightly each
// binds. Nothing else decides them, so a level that is wrong for one pair of
// operators is a program that means something else on one target. The two
// texts of a tree must therefore answer the same thing, value or error, and
// the targets are the judges: this file only writes the trees.
//
//   node generate.js <out.json>
const fs = require('fs');
const path = require('path');
const dist = path.join(__dirname, '..', '..', '..', 'dist', 'src', 'compilers');

const TARGETS = {
  js: {
    code: require(path.join(dist, 'js-code.js')),
    keywords: ['null', 'true', 'false'],
    unary: (c) => [
      ['-', (x) => c.sign('-', x, false)],
      ['!', (x) => c.not(x)],
      ['.toUpperCase()', (x) => c.method(x, 'toUpperCase')],
      ['.length', (x) => c.property(x, 'length')],
    ],
  },
  ruby: {
    code: require(path.join(dist, 'ruby-code.js')),
    keywords: ['nil', 'true', 'false'],
    unary: (c) => [
      ['!', (x) => c.not(x)],
      ['.nil?', (x) => c.method(x, 'nil?')],
      ['.abs', (x) => c.method(x, 'abs')],
    ],
  },
  python: {
    code: require(path.join(dist, 'python-code.js')),
    keywords: ['None', 'True', 'False'],
    unary: (c) => [
      ['-', (x) => c.negative(x)],
      ['not', (x) => c.not(x)],
      ['is None', (x) => c.isNone(x)],
      ['is not None', (x) => c.isNotNone(x)],
      ['.upper()', (x) => c.method(x, 'upper')],
      ['.year', (x) => c.property(x, 'year')],
    ],
  },
  sql: {
    code: require(path.join(dist, 'sql-code.js')),
    keywords: ['NULL', 'TRUE', 'FALSE'],
    binary: (c) => [
      ['IS DISTINCT FROM', (x, y) => c.isDistinct(x, y)],
      ['IS NOT DISTINCT FROM', (x, y) => c.isNotDistinct(x, y)],
    ],
    unary: (c) => [
      ['-', (x) => c.sign('-', x, false)],
      ['NOT', (x) => c.not(x)],
      ['IS NULL', (x) => c.isNull(x)],
      ['IS NOT NULL', (x) => c.isNotNull(x)],
      ['IS NOT TRUE', (x) => c.isNotTrue(x)],
      ['::text', (x) => c.cast(x, 'text')],
    ],
  },
};

const out = {};
for (const [target, { code: c, keywords, unary, binary }] of Object.entries(TARGETS)) {
  const [nil, yes, no] = keywords.map((k) => c.keyword(k));
  // Three leaves a tree is filled with, of each kind an operator may take. A
  // tree that is ill-typed for the target fails the same way in both texts.
  const leaves = [
    [c.num(7), c.num(2), c.num(3)],
    [c.num(1), c.num(5), c.num(4)],
    [yes, no, yes],
    [no, yes, no],
    [no, no, yes],
    [nil, c.num(2), yes],
    [c.num(-3), c.num(2.5), c.num(-1)],
    [c.str('a'), c.str('b'), c.str('c')],
  ];
  const binaries = [...c.OPERATORS.map((o) => [o, (x, y) => c.op(x, o, y)]), ...(binary ? binary(c) : [])];
  const unaries = unary(c);
  const cases = [];
  const add = (name, build) => {
    for (const [x, y, z] of leaves) {
      let written, grouped;
      try {
        written = c.toText(build((v) => v, x, y, z));
        grouped = c.toText(build((v) => c.paren(v), x, y, z));
      } catch (e) {
        // A constructor may refuse a tree outright. That is not a grouping.
        continue;
      }
      cases.push({ name, written, grouped });
    }
  };
  // A value is an operand too: `1.upper()` is not `(1).upper()` to every target.
  for (const [outer, U] of unaries) add(`${outer} x`, (g, x) => U(g(x)));
  for (const [outer, B] of binaries) add(`x ${outer} y`, (g, x, y) => B(g(x), g(y)));
  for (const [outer, B] of binaries) {
    for (const [inner, b] of binaries) {
      add(`(x ${inner} y) ${outer} z`, (g, x, y, z) => B(g(b(x, y)), z));
      add(`x ${outer} (y ${inner} z)`, (g, x, y, z) => B(x, g(b(y, z))));
    }
    for (const [inner, u] of unaries) {
      add(`(${inner} x) ${outer} y`, (g, x, y) => B(g(u(x)), y));
      add(`x ${outer} (${inner} y)`, (g, x, y) => B(x, g(u(y))));
    }
  }
  for (const [outer, U] of unaries) {
    for (const [inner, b] of binaries) add(`${outer} (x ${inner} y)`, (g, x, y) => U(g(b(x, y))));
    for (const [inner, u] of unaries) add(`${outer} (${inner} x)`, (g, x) => U(g(u(x))));
  }
  out[target] = cases;
}
fs.writeFileSync(process.argv[2], JSON.stringify(out));
