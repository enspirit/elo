#!/usr/bin/env node
/* Runs the matrix on JavaScript. An outcome is a value, written the way the
 * three runners agree on, or a failure: `!schema` and its kind when it is one
 * of Elo's, `!refused` when a helper raised it without a kind, and `!native`
 * when the host did. */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { DateTime, Duration, Interval } = require(path.join(__dirname, '..', '..', '..', 'node_modules/luxon'));

const matrix = JSON.parse(fs.readFileSync(process.argv[2]));
const mine = matrix.targets.js;
const load = (code) => new Function('DateTime', 'Duration', 'Interval', `return (${code})(null)`)(DateTime, Duration, Interval);
const number = (x) => (Number.isFinite(x) ? String(+x.toPrecision(9)) : String(x));

function show(v) {
  if (v === null) return 'null';
  if (v === undefined) return 'UNDEFINED';
  if (typeof v === 'number') return number(v);
  if (typeof v === 'string') return JSON.stringify(v);
  if (typeof v === 'boolean') return String(v);
  if (typeof v === 'function') return 'FN';
  if (Array.isArray(v)) return `[${v.map(show)}]`;
  if (Duration.isDuration(v)) return `DUR${number(v.toMillis())}`;
  if (DateTime.isDateTime(v)) return `DT${number(v.toMillis())}`;
  if (Interval.isInterval(v)) return 'IV';
  return `{${Object.keys(v).map((k) => `${k}:${show(v[k])}`)}}`;
}

/** A plain Error is one a helper threw on purpose, without a kind; any other class is the host's. */
function failure(e) {
  if (e && e.kind) return `!${e.kind}`;
  return e && e.constructor === Error ? '!refused' : `!native ${e && e.constructor && e.constructor.name} ${e && e.message}`;
}

const values = mine.values.map(load);
const values3 = mine.values3.map(load);
/** Every combination of the pool, handed to `call` as its operands. */
function everyCombination(arity, call) {
  const pool = arity === 3 ? values3 : values;
  const results = [];
  const walk = (args) => {
    if (args.length === arity) {
      let outcome;
      try { outcome = show(call(args)); } catch (e) { outcome = failure(e); }
      return void results.push(outcome);
    }
    for (const value of pool) walk([...args, value]);
  };
  walk([]);
  return results;
}

const out = matrix.calls.map((call, index) => {
  let fn;
  // Code the target cannot read is the host's own error on every combination.
  try { fn = load(mine.calls[index]); } catch (e) { fn = () => { throw e; }; }
  return everyCombination(call.arity, (args) => fn(...args));
});
/** The same calls compiled with their operands declared: the operands are the fields of the input. */
const declared = matrix.calls.map((call, index) => mine.declared[index].map((code) => {
  const fn = new Function('DateTime', 'Duration', 'Interval', `return (${code})`)(DateTime, Duration, Interval);
  return everyCombination(call.arity, ([a, b, c]) => fn({ a, b, c }));
}));
fs.writeFileSync(process.argv[3], JSON.stringify({ calls: out, declared }));
