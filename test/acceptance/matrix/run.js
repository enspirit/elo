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
const out = matrix.calls.map((call, index) => {
  const fn = load(mine.calls[index]);
  const pool = call.arity === 3 ? values3 : values;
  const results = [];
  const walk = (args) => {
    if (args.length === call.arity) {
      let outcome;
      try { outcome = show(fn(...args)); } catch (e) { outcome = failure(e); }
      return void results.push(outcome);
    }
    for (const value of pool) walk([...args, value]);
  };
  walk([]);
  return results;
});
fs.writeFileSync(process.argv[3], JSON.stringify(out));
