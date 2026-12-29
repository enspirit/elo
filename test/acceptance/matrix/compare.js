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
 *
 * And for every call compiled again with its operands declared, as `--optimize
 * --input-type` compiles it, on every combination all the same:
 *
 *  4. values of the declared types get what the call gets with nothing known;
 *  5. values the declaration forbids get that too, or one of Elo's failures:
 *     never the host's own error and never another answer. A declared type is
 *     a promise, and a broken one must not reach the target's own operators.
 *
 * OPEN lists the calls that do not hold yet, each with the reason. It is a
 * to-do list: an entry that holds is reported, so that the list cannot rot.
 */
'use strict';

const fs = require('node:fs');

const [matrixFile, ...outcomeFiles] = process.argv.slice(2);
const matrix = JSON.parse(fs.readFileSync(matrixFile));
const TARGETS = ['js', 'ruby', 'python'];
const read = outcomeFiles.map((file) => JSON.parse(fs.readFileSync(file)));
const outcomes = read.map((file) => file.calls);
const declaredOutcomes = read.map((file) => file.declared);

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

/**
 * A function called with a number of arguments it does not take: JavaScript
 * drops or invents them, Ruby and Python raise their own error. What Elo says
 * of it is a decision about the language, not taken here. Counted, so that the
 * day it is taken this stops matching and says so.
 */
const ARITY = /^!native (ArgumentError wrong number of arguments|TypeError .*positional argument)/;
let arity = 0;

let failed = 0;
let checked = 0;
matrix.calls.forEach((call, callIndex) => {
  const perTarget = outcomes.map((all) => all[callIndex]);
  const problems = [];
  for (let i = 0; i < perTarget[0].length; i++) {
    const row = perTarget.map((results) => results[i]);
    checked++;
    const native = row.findIndex((outcome) => /^!native|^UNDEFINED|^OBJECT/.test(outcome));
    if (row.some((outcome) => ARITY.test(outcome))) {
      arity++;
    } else if (native >= 0) {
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

/** The kinds of the operands of combination `index`, in order. */
function operandKinds(call, index) {
  const pool = call.arity === 3 ? matrix.kinds3 : matrix.kinds;
  const kinds = [];
  for (let position = 0; position < call.arity; position++) {
    kinds.unshift(pool[index % pool.length]);
    index = Math.floor(index / pool.length);
  }
  return kinds;
}

/** Whether a value of kind `actual` is what a declaration of `declared` promises. */
// A Date is not what a Datetime declaration promises: Ruby holds them in two
// classes, and refuses the one for the other rather than guess the hour.
const HONEST = { float: ['int', 'float'] };
const keeps = (declared, actual) => declared === 'any' || (HONEST[declared] ?? [declared]).includes(actual);

let declaredChecked = 0;
matrix.calls.forEach((call, callIndex) => {
  const problems = [];
  call.declaredAs.forEach((declaredAs, variant) => {
    TARGETS.forEach((target, t) => {
      const plain = outcomes[t][callIndex];
      const typed = declaredOutcomes[t][callIndex][variant];
      for (let i = 0; i < plain.length; i++) {
        declaredChecked++;
        const honest = operandKinds(call, i).every((kind, position) => keeps(declaredAs[position], kind));
        const where = `declared (${declaredAs.join(', ')}), given ${operands(call, i)}: ${target}`;
        if (/^!native|^UNDEFINED|^OBJECT/.test(typed[i])) {
          problems.push(`${where} raised on its own: ${typed[i].slice(0, 90)}`);
        } else if (typed[i] !== plain[i] && (honest || !typed[i].startsWith('!'))) {
          problems.push(`${where} answers ${typed[i].slice(0, 40)}, and ${plain[i].slice(0, 40)} with nothing declared`);
        }
      }
    });
  });
  if (problems.length > 0 && !OPEN[call.name]) {
    failed++;
    console.log(`  ✗ ${call.name} with its operands declared: ${problems.length}`);
    for (const problem of problems.slice(0, 4)) console.log(`      ${problem}`);
  }
});
console.log(`Declared operands: ${matrix.calls.reduce((n, call) => n + call.declaredAs.length, 0)} signatures, ${declaredChecked} combinations`);

if (arity === 0) {
  failed++;
  console.log('  ✗ no call with the wrong number of arguments reaches the host any more: remove ARITY');
} else {
  console.log(`Open: ${arity} combinations call a function with a number of arguments it does not take`);
}

const open = Object.keys(OPEN).length;
console.log(`Matrix: ${matrix.calls.length} calls, ${checked} combinations, ${failed} failed, ${open} open`);
process.exit(failed === 0 ? 0 : 1);
