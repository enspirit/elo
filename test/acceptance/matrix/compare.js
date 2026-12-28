#!/usr/bin/env node
/*
 * What the matrix must show, for every call on every combination of values:
 *
 *  1. the outcome is a value or one of Elo's failures, never an error the host
 *     raised on its own: that is an operand reaching an operator of the target
 *     that Elo did not ask for;
 *  2. JavaScript, Ruby and Python have the same outcome;
 *  3. a value is of the type src/typedefs.ts declares for the call, when it
 *     declares one: the checker and --optimize emit from that type.
 *
 * OPEN lists the calls that do not hold yet, each with the reason. It is a
 * to-do list: an entry that holds is reported, so that the list cannot rot.
 */
'use strict';

const fs = require('node:fs');

const [matrixFile, ...outcomeFiles] = process.argv.slice(2);
const matrix = JSON.parse(fs.readFileSync(matrixFile));
const TARGETS = ['js', 'ruby', 'python'];
const outcomes = outcomeFiles.map((file) => JSON.parse(fs.readFileSync(file)));

/**
 * A condition that is not a Bool is true or false by the target's own rule:
 * '' and [] are false on Python and true on Ruby. What it should be is a
 * decision about the language, a breaking one, and not taken here.
 */
const CONDITION = 'a condition that is not a Bool follows the target\'s own truth';
const OPEN = {
  'and/2': CONDITION, 'or/2': CONDITION, 'not/1': CONDITION, 'if': CONDITION, 'guard': CONDITION,
  'assert/1': CONDITION, 'assert/2': CONDITION,
};

/** How a declared type shows in an outcome. Int and Float are one: JavaScript has one number. */
const SHOWN = {
  int: /^-?[0-9.e+-]+$|^-?Infinity$|^NaN$/, float: /^-?[0-9.e+-]+$|^-?Infinity$|^NaN$/, string: /^"/, bool: /^(true|false)$/,
  array: /^\[/, object: /^\{/, date: /^DT/, datetime: /^DT/, duration: /^DUR/, interval: /^IV$/, fn: /^FN$/,
  null: /^null$/,
};

function operands(call, index) {
  const pool = call.arity === 3 ? matrix.values3 : matrix.values;
  const args = [];
  for (let position = 0; position < call.arity; position++) {
    args.unshift(pool[index % pool.length]);
    index = Math.floor(index / pool.length);
  }
  return args.join(' , ');
}

let failed = 0;
let checked = 0;
matrix.calls.forEach((call, callIndex) => {
  const perTarget = outcomes.map((all) => all[callIndex]);
  const problems = [];
  for (let i = 0; i < perTarget[0].length; i++) {
    const row = perTarget.map((results) => results[i]);
    checked++;
    const native = row.findIndex((outcome) => /^!native|^UNDEFINED|^OBJECT/.test(outcome));
    if (native >= 0) {
      problems.push(`${operands(call, i)}: ${TARGETS[native]} raised on its own: ${row[native].slice(0, 100)}`);
    } else if (new Set(row).size > 1) {
      problems.push(`${operands(call, i)}: ${row.map((outcome, t) => `${TARGETS[t]} ${outcome.slice(0, 40)}`).join(' | ')}`);
    } else if (call.declared[i] && SHOWN[call.declared[i]] && !row[0].startsWith('!') && !SHOWN[call.declared[i]].test(row[0])) {
      problems.push(`${operands(call, i)}: declared ${call.declared[i]}, answers ${row[0].slice(0, 40)}`);
    }
  }
  const open = OPEN[call.name];
  if (open && problems.length === 0) {
    failed++;
    console.log(`  ✗ ${call.name} is listed as open and holds: remove it from OPEN`);
  } else if (!open && problems.length > 0) {
    failed++;
    console.log(`  ✗ ${call.name}: ${problems.length} of ${perTarget[0].length}`);
    for (const problem of problems.slice(0, 5)) console.log(`      ${problem}`);
  }
});

const open = Object.keys(OPEN).length;
console.log(`Matrix: ${matrix.calls.length} calls, ${checked} combinations, ${failed} failed, ${open} open`);
process.exit(failed === 0 ? 0 : 1);
