import { describe, it } from 'node:test';
import assert from 'node:assert';
import { parse } from '../../src/parser';
import { transform } from '../../src/transform';
import { emit } from '../../src/compilers/_emit';
import { sqlEmitter } from '../../src/compilers/sql';
import { toText } from '../../src/compilers/sql-code';
import { NameScope } from '../../src/scope';
import { IRExpr } from '../../src/ir';

// The same IR node emitted under two scopes: `x` is a let-bound name in the
// first and a column of the data in the second, so its text must differ.
describe('SQL member chain root', () => {
  const ir = transform(parse('let x = {a: 1} in x.a'), new Map(), new Set(), { allowUndefinedVariables: true });
  const chain = (ir as Extract<IRExpr, { type: 'let' }>).body;
  // One memo for the whole compile, as compileToSQL makes it: the two emissions share it.
  const options = { stripGuards: false, memo: new Map() };
  const emitIn = (scope: string[]) =>
    toText(emit(chain, sqlEmitter, options, new Set(), new NameScope(undefined, scope)));

  it('emits the root in the scope it is asked in, not the one emitted before', () => {
    const bound = emitIn(['x']);
    const free = emitIn([]);
    assert.notStrictEqual(free, bound);
    assert.ok(free.includes('x'), `a free root is a column, got ${free}`);
  });
});
