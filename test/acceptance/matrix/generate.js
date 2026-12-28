#!/usr/bin/env node
/*
 * The matrix: every function and operator, called on every kind of value
 * through a lambda, so that nothing is known about its operands.
 *
 * This writes what the three runners need: the compiled functions, the
 * compiled values, the two preludes, and for each call the type the table in
 * src/typedefs.ts declares for it. See test-matrix.sh.
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..', '..', '..');
const dist = (name) => require(path.join(root, 'dist/src', name));
const { parse } = dist('parser');
const { eloTypeDefs } = dist('typedefs');
const COMPILE = {
  js: dist('compilers/javascript').compileToJavaScript,
  ruby: dist('compilers/ruby').compileToRuby,
  python: dist('compilers/python').compileToPython,
};

/** One value at least of every kind, and the ones a host language is lax about. */
const VALUES = [
  ['null', 'null'], ['true', 'bool'], ['false', 'bool'], ['1', 'int'], ['-1', 'int'], ['2', 'int'],
  ['2.5', 'float'], ["'abc'", 'string'], ["''", 'string'], ["'2'", 'string'], ["'1'", 'string'],
  ['[]', 'array'], ['[1, 2]', 'array'], ["['b', 'a']", 'array'], ['{a: 1}', 'object'],
  ['{length: 0}', 'object'], ['D2024-01-15', 'date'], ['P1D', 'duration'], ['fn( x ~> x )', 'fn'],
  ['Interval({start: D2024-01-01, end: D2024-02-01})', 'interval'],
];
/** Fewer for three operands: the product is the cube. */
const VALUES3 = [
  ['null', 'null'], ['true', 'bool'], ['1', 'int'], ['2', 'int'], ["''", 'string'], ["'a'", 'string'],
  ['2.5', 'float'], ["'abc'", 'string'], ['[1, 2]', 'array'], ['{a: 1}', 'object'], ['P1D', 'duration'],
  ['fn( x, y ~> x )', 'fn'],
];

const BINARY = {
  add: '+', sub: '-', mul: '*', div: '/', mod: '%', pow: '^', lt: '<', gt: '>', lte: '<=', gte: '>=',
  eq: '==', neq: '!=', and: 'and', or: 'or',
};
const UNARY = { neg: '-', pos: '+', not: 'not ' };

const calls = [];
for (const name of eloTypeDefs.functionNames()) {
  // u32 and its kind are emitted by the bits32 module only; assertFails takes a block.
  if (name.includes('_') || /^(u32|xor32|assertFails)$/.test(name)) continue;
  const arities = new Set(eloTypeDefs.signaturesOf(name).map((signature) => signature.length));
  for (const arity of arities) {
    if (arity === 0 || arity > 3) continue;
    const params = ['a', 'b', 'c'].slice(0, arity);
    const body = BINARY[name] && arity === 2 ? `a ${BINARY[name]} b`
      : UNARY[name] && arity === 1 ? `${UNARY[name]}a`
        : name === 'extract' ? "extract(a, 'a{{x}}')"
          : `${name}(${params.join(', ')})`;
    calls.push({ name: `${name}/${arity}`, fn: name, arity, source: `fn( ${params.join(', ')} ~> ${body} )` });
  }
}
calls.push(
  { name: 'if', arity: 1, source: 'fn( a ~> if a then 1 else 2 )' },
  { name: 'alternative', arity: 2, source: 'fn( a, b ~> a | b )' },
  { name: 'member', arity: 1, source: 'fn( a ~> a.length )' },
  { name: 'guard', arity: 1, source: 'fn( a ~> guard a in 1 )' },
);

/** What the table declares for a call on operands of these types, when it declares one. */
function declared(call, types) {
  if (!call.fn || !eloTypeDefs.has(call.fn, types.map((kind) => ({ kind })))) return null;
  return eloTypeDefs.lookup(call.fn, types.map((kind) => ({ kind }))).kind;
}

const out = { values: VALUES.map(([source]) => source), values3: VALUES3.map(([source]) => source), calls: [], targets: {} };
for (const call of calls) {
  const pool = call.arity === 3 ? VALUES3 : VALUES;
  const results = [];
  const walk = (types) => {
    if (types.length === call.arity) return void results.push(declared(call, types));
    for (const [, kind] of pool) walk([...types, kind]);
  };
  walk([]);
  out.calls.push({ name: call.name, arity: call.arity, source: call.source, declared: results });
}
for (const [target, compile] of Object.entries(COMPILE)) {
  out.targets[target] = {
    values: VALUES.map(([source]) => compile(parse(source))),
    values3: VALUES3.map(([source]) => compile(parse(source))),
    calls: calls.map((call) => compile(parse(call.source))),
    prelude: target === 'js' ? '' : execFileSync(path.join(root, 'bin/eloc'), ['--prelude-only', '-t', target]).toString(),
  };
}
fs.writeFileSync(process.argv[2], JSON.stringify(out));
