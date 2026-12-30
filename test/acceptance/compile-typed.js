#!/usr/bin/env node
/*
 * The fixtures compiled with every type the checker finds, one line of code per
 * line of source: ELO_OPTIMIZE=1, the mirror of --force-dynamic.
 *
 * eloc compiles that way only under a declared input type, where the input is
 * read first and a program that cannot be typed is refused. The corpus takes
 * no input and holds programs nothing can type, so this compiles each line with
 * the types there are and for UTC, as the fixtures are, and with none when the checker reported on it.
 *
 *   compile-typed.js -t <target> [-x] <file>
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const dist = (name) => require(path.join(__dirname, '../../dist/src', name));
const { parse } = dist('parser');
const { typecheckWithAnnotations } = dist('typecheck');
const { loadProgram, scopeProgram, readProgram, hasNoExpression } = dist('modules');
const { nodeLoader } = dist('node-loader');
const COMPILE = {
  js: dist('compilers/javascript').compileToJavaScript,
  ruby: dist('compilers/ruby').compileToRuby,
  python: dist('compilers/python').compileToPython,
  sql: dist('compilers/sql').compileToSQL,
};

const args = process.argv.slice(2);
const file = args.pop();
const target = args[args.indexOf('-t') + 1];
const execute = args.includes('-x');

// What does not compile is written out as no target reads it: an empty program
// would run, and pass.
process.on('uncaughtException', (error) => {
  console.error(error);
  console.log(`)}] ${file} does not compile`);
  process.exit(1);
});

const scope = loadProgram(fs.readFileSync(file, 'utf-8'), { loader: nodeLoader(), file, locations: true });
const lines = readProgram(scope.body, true).map((source, index) => {
  if (hasNoExpression(source)) return '';
  const ast = scopeProgram(scope, parse(source, { locations: true, file, firstLine: index + 1 }));
  const { types } = typecheckWithAnnotations(ast, { allowUndefinedVariables: target === 'sql' });
  return COMPILE[target](ast, { types, timezone: 'UTC', ...(target === 'sql' ? {} : { execute }) });
});
console.log(lines.join('\n'));
