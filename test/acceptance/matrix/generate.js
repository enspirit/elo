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
const { parse, parseTypeExpr } = dist('parser');
const { typecheckWithAnnotations } = dist('typecheck');
const { eloTypeDefs } = dist('typedefs');
const { calledOperands } = dist('functions');
const COMPILE = {
  js: dist('compilers/javascript').compileToJavaScript,
  ruby: dist('compilers/ruby').compileToRuby,
  python: dist('compilers/python').compileToPython,
};

/** One value at least of every kind, and the ones a host language is lax about. */
const VALUES = [
  ['null', 'null'], ['true', 'bool'], ['false', 'bool'], ['0', 'int'], ['1', 'int'], ['-1', 'int'], ['2', 'int'],
  ['2.5', 'float'], ['0.1', 'float'], ["'abc'", 'string'], ["''", 'string'], ["'2'", 'string'], ["'1'", 'string'],
  ['[]', 'array'], ['[1, 2]', 'array'], ["['b', 'a']", 'array'], ['{a: 1}', 'object'],
  ['{length: 0}', 'object'], ['D2024-01-15', 'date'], ['P1D', 'duration'], ['fn( x ~> x )', 'fn'],
  ['Interval({start: D2024-01-01, end: D2024-02-01})', 'interval'],
];
/** Fewer for three operands: the product is the cube. */
const VALUES3 = [
  ['null', 'null'], ['true', 'bool'], ['0', 'int'], ['1', 'int'], ['2', 'int'], ["''", 'string'], ["'a'", 'string'],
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
    // An operand the function calls is a function written in the program, or
    // the call does not compile: it is written in place, and is no unknown.
    const called = calledOperands(name, arity);
    const lambda = name === 'reduce' ? 'fn( x, y ~> x )' : 'fn( x ~> x )';
    const slots = ['a', 'b', 'c'].slice(0, arity).map((param, i) => (called.includes(i) ? lambda : param));
    const params = slots.filter((_, i) => !called.includes(i));
    const body = ([a, b] = slots, all = slots) => BINARY[name] && arity === 2 ? `${a} ${BINARY[name]} ${b}`
      : UNARY[name] && arity === 1 ? `${UNARY[name]}${a}`
        : name === 'extract' ? `extract(${a}, 'a{{x}}')`
          : `${name}(${all.join(', ')})`;
    const onInput = slots.map((slot, i) => (called.includes(i) ? slot : `_.${slot}`));
    calls.push({
      name: `${name}/${arity}`, fn: name, arity: params.length, body, slots, called,
      source: `fn( ${params.join(', ')} ~> ${body()} )`,
      // The same call on the fields of an input: what a declared input type types.
      onInput: called.length > 0 ? null : body(onInput, onInput),
    });
  }
}
/**
 * Each call again with one operand written in place, of each kind in turn, and
 * the others unknown: `fn( b ~> indexOf({a: 1}, b) )`. The compiler knows the
 * type of the written one, and that is the operand nobody checked: its type is
 * known, so it was left alone, and wrong, so it reached the target's own
 * method. Counted with the other calls, and held to the same three rules.
 */
const WRITTEN = VALUES3;
for (const call of [...calls]) {
  // A condition that is not a Bool is listed as open in compare.js, written or not.
  if (call.arity < 2 || /^(and|or|assert)\//.test(call.name)) continue;
  for (let position = 0; position < call.slots.length; position++) {
    if (call.called.includes(position)) continue;
    for (const [literal] of WRITTEN) {
      const unknown = call.slots.filter((_, i) => i !== position && !call.called.includes(i));
      const operands = call.slots.map((slot, i) => (i === position ? `(${literal})` : slot));
      calls.push({
        name: `${call.name} with operand ${position + 1} written ${literal}`,
        arity: unknown.length,
        source: `fn( ${unknown.join(', ')} ~> ${call.body(operands, operands)} )`,
        written: true,
      });
    }
  }
}
calls.push(
  { name: 'if', arity: 1, source: 'fn( a ~> if a then 1 else 2 )' },
  { name: 'alternative', arity: 2, source: 'fn( a, b ~> a | b )' },
  { name: 'member', arity: 1, source: 'fn( a ~> a.length )' },
  { name: 'guard', arity: 1, source: 'fn( a ~> guard a in 1 )' },
);

/** What the table declares for a call on operands of these types, when it declares one. */
function declared(call, unknown) {
  if (!call.fn) return null;
  // The operands written in place are functions, among the types of the others.
  const types = [...unknown];
  for (const position of call.called) types.splice(position, 0, 'fn');
  if (!eloTypeDefs.has(call.fn, types.map((kind) => ({ kind })))) return null;
  return eloTypeDefs.lookup(call.fn, types.map((kind) => ({ kind }))).kind;
}

/**
 * The type expression that declares an operand of each kind. A signature that
 * takes a function or an interval has none, and is left to the untyped matrix.
 */
const DECLARED_AS = {
  int: 'Int', float: 'Float', bool: 'Bool', string: 'String', date: 'Date', datetime: 'Datetime',
  duration: 'Duration', array: '[Any]', object: '{...}', null: 'Null', any: 'Any',
};

/**
 * Each call again, once per signature, with its operands declared of the types
 * the signature takes: `_.a + _.b` for an input of type `{a: Int, b: Int}`. The
 * runners hand it every combination of values all the same, most of which the
 * declaration forbids. In three ways:
 *
 *  - `typed`: the types only choose the implementations, and nothing checks the
 *    values but the emitted code;
 *  - `read`: `--input-type`, where the input is read by its type first;
 *  - `trusted`: `--trust-input`, which is about the values the type allows only.
 */
function declaredVariants(call) {
  if (!call.onInput) return [];
  const variants = [];
  const seen = new Set();
  for (const signature of eloTypeDefs.signaturesOf(call.fn)) {
    if (signature.length !== call.slots.length) continue;
    const kinds = signature.map((type) => type.kind);
    if (kinds.some((kind) => !DECLARED_AS[kind]) || kinds.every((kind) => kind === 'any')) continue;
    if (seen.has(kinds.join())) continue;
    seen.add(kinds.join());
    const fields = kinds.map((kind, i) => `${'abc'[i]}: ${DECLARED_AS[kind]}`).join(', ');
    // `{...}` reads a record of any fields and keeps none of them. The input
    // of the runners has a, b and c, whatever the call takes.
    const wholeFields = fields.replaceAll('{...}', '{...: Any}');
    const ast = parse(call.onInput);
    const { types, diagnostics } = typecheckWithAnnotations(ast, { inputType: parseTypeExpr(`{${fields}}`) });
    // A program the checker reported on has no types to compile from.
    if (diagnostics.length > 0) continue;
    const compiled = {};
    for (const [target, compile] of Object.entries(COMPILE)) compiled[target] = compile(ast, { types });
    variants.push({ kinds, mode: 'typed', compiled });
    for (const mode of ['read', 'trusted']) {
      const input = {};
      try {
        for (const [target, compile] of Object.entries(COMPILE)) {
          input[target] = compile(ast, { inputType: `{${wholeFields}, ...}`, trustInput: mode === 'trusted' });
        }
      } catch (error) {
        // An operand nothing is known of: strict typing refuses the program.
        if (error.name !== 'TypecheckError') throw error;
        continue;
      }
      variants.push({ kinds, mode, compiled: input });
    }
  }
  return variants;
}

/** A call the compiler refuses on a target is not one to run: the refusal is the answer. */
const compiles = (call) => Object.values(COMPILE).every((compile) => {
  try { compile(parse(call.source)); return true; } catch { return false; }
});
const kept = calls.filter((call) => !call.written || compiles(call));

const out = { values: VALUES.map(([source]) => source), values3: VALUES3.map(([source]) => source), calls: [], targets: {} };
for (const call of kept) {
  const pool = call.arity === 3 ? VALUES3 : VALUES;
  const results = [];
  const walk = (types) => {
    if (types.length === call.arity) return void results.push(declared(call, types));
    for (const [, kind] of pool) walk([...types, kind]);
  };
  walk([]);
  out.calls.push({ name: call.name, arity: call.arity, source: call.source, declared: results });
}
const variants = kept.map(declaredVariants);
out.calls.forEach((call, index) => {
  call.declaredAs = variants[index].map((variant) => variant.kinds);
  call.modes = variants[index].map((variant) => variant.mode);
});
const kindsOf = (pool) => pool.map(([, kind]) => kind);
out.kinds = kindsOf(VALUES);
out.kinds3 = kindsOf(VALUES3);
for (const [target, compile] of Object.entries(COMPILE)) {
  out.targets[target] = {
    values: VALUES.map(([source]) => compile(parse(source))),
    values3: VALUES3.map(([source]) => compile(parse(source))),
    modes: variants.map((ofCall) => ofCall.map((variant) => variant.mode)),
    calls: kept.map((call) => compile(parse(call.source))),
    declared: variants.map((ofCall) => ofCall.map((variant) => variant.compiled[target])),
    prelude: target === 'js' ? '' : execFileSync(path.join(root, 'bin/eloc'), ['--prelude-only', '-t', target]).toString(),
  };
}
fs.writeFileSync(process.argv[2], JSON.stringify(out));
