import { describe, it } from 'node:test';
import assert from 'node:assert';
import * as vm from 'node:vm';
import { compileToJavaScript, compileToJavaScriptWithMeta } from '../../src/compilers/javascript';
import { compileToRuby, compileToRubyWithMeta } from '../../src/compilers/ruby';
import { compileToPython, compileToPythonWithMeta } from '../../src/compilers/python';
import { compileToSQL, compileToSQLWithMeta } from '../../src/compilers/sql';
import { transform } from '../../src/transform';
import { typecheck, typecheckWithType, typecheckWithAnnotations, typecheckStructural, refuseMissingSignature } from '../../src/typecheck';
import { parse } from '../../src/parser';
import { scopeProgram } from '../../src/modules';

/**
 * Every exported entry point that takes an AST refuses a value that is not an
 * Elo AST, before reading it. Otherwise a caller could bypass the validator by
 * choosing a different door.
 */
describe('Entry points - every AST door refuses a value that is not an AST', () => {
  const doors: [string, (ast: never) => unknown][] = [
    ['compileToJavaScript', compileToJavaScript],
    ['compileToRuby', compileToRuby],
    ['compileToPython', compileToPython],
    ['compileToSQL', compileToSQL],
    ['compileToJavaScriptWithMeta', compileToJavaScriptWithMeta],
    ['compileToRubyWithMeta', compileToRubyWithMeta],
    ['compileToPythonWithMeta', compileToPythonWithMeta],
    ['compileToSQLWithMeta', compileToSQLWithMeta],
    ['transform', (ast) => transform(ast)],
    ['typecheck', (ast) => typecheck(ast)],
    ['typecheckWithType', (ast) => typecheckWithType(ast)],
    ['typecheckWithAnnotations', (ast) => typecheckWithAnnotations(ast)],
    ['typecheckStructural', (ast) => typecheckStructural(ast)],
    ['refuseMissingSignature', (ast) => refuseMissingSignature(ast)],
    ['scopeProgram', (ast) => scopeProgram(undefined, ast)],
  ];

  const hostiles: [string, () => unknown][] = [
    ['an unknown node kind', () => ({ type: 'nope' })],
    ['a foreign-context let', () => vm.runInNewContext(
      "({ type: 'let', bindings: [{ name: 'x', value: { type: 'literal', value: 1 } }], body: { type: 'variable', name: 'x' } })",
    )],
    ['a forged array method', () => {
      const ast = parse("let x = 1 in x") as unknown as { bindings: unknown[] };
      Object.setPrototypeOf(ast.bindings, { map() { (globalThis as Record<string, unknown>).__forged = true; return []; } });
      return ast;
    }],
  ];

  for (const [door, call] of doors) {
    for (const [what, make] of hostiles) {
      it(`${door} refuses ${what}`, () => {
        delete (globalThis as Record<string, unknown>).__forged;
        assert.throws(() => call(make() as never), /Invalid/);
        assert.strictEqual((globalThis as Record<string, unknown>).__forged, undefined, 'a forged method was run');
      });
    }
  }
});
