import { describe, it } from 'node:test';
import assert from 'node:assert';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { validateAst, DEFAULT_MAX_VALUES, AstValidationResult } from '../../src/ast-validator';
import { parse } from '../../src/parser';
import * as ast from '../../src/ast';
import { AST_SAMPLES, AstKind } from '../support/ast-validator-samples';

type Root = 'expr' | 'typeExpr';

function rootOf(node: object): Root {
  return 'kind' in node ? 'typeExpr' : 'expr';
}

function discriminatorOf(root: Root): string {
  return root === 'expr' ? 'type' : 'kind';
}

function assertAccepted(result: AstValidationResult, what: string): void {
  assert.deepStrictEqual(result, { ok: true }, `${what} should be accepted`);
}

/** Refused, with at least one error at `path` or below it. */
function assertRefusedAt(result: AstValidationResult, path: string, what: string): void {
  assert.strictEqual(result.ok, false, `${what} should be refused`);
  if (result.ok) return;
  assert.ok(result.errors.length > 0, `${what}: no errors`);
  for (const e of result.errors) {
    assert.strictEqual(typeof e.path, 'string');
    assert.strictEqual(typeof e.reason, 'string');
    assert.ok(e.reason.length > 0);
  }
  const hit = result.errors.some((e) => e.path === path || e.path.startsWith(path + '/'));
  assert.ok(hit, `${what}: expected an error at ${JSON.stringify(path)}, got ${JSON.stringify(result.errors)}`);
}

/** A copy of a plain record with own data properties only. */
function copy(node: object): Record<string, unknown> {
  return { ...(node as Record<string, unknown>) };
}

/** A value of the wrong JSON category for whatever `value` is. */
function wrongFor(value: unknown): unknown {
  return typeof value === 'string' ? 42 : 'not a valid value';
}

/** A callable carrying the same own properties as `value`, with methods. */
function callableMimic(value: unknown): unknown {
  const fn = Object.assign(function mimic() { return 1; }, { toString: () => 'x', valueOf: () => 1 });
  if (value && typeof value === 'object') {
    // defineProperty rather than assign: a function's own `name` and `length`
    // are read-only, and the mimic must carry the node's fields all the same.
    for (const [k, v] of Object.entries(value)) {
      Object.defineProperty(fn, k, { value: v, enumerable: true, writable: true, configurable: true });
    }
  }
  return fn;
}

/** A class instance carrying the same own properties as `value`. */
function instanceMimic(value: unknown): unknown {
  class Mimic { method(): number { return 1; } }
  const obj = new Mimic();
  if (value && typeof value === 'object') Object.assign(obj, value);
  return obj;
}

// One describe block per AST node kind, driven by the exhaustive sample table.
for (const kind of Object.keys(AST_SAMPLES) as AstKind[]) {
  const samples = AST_SAMPLES[kind];
  const full = samples.valid[0] as object;
  const root = rootOf(full);
  const disc = discriminatorOf(root);
  const optional = new Set(Object.keys(samples.optionalFields));

  describe(`AST validator - ${kind}`, () => {
    it('accepts every valid sample', () => {
      for (const sample of samples.valid) {
        assertAccepted(validateAst(sample, { root }), JSON.stringify(sample));
      }
    });

    it('the full sample carries every optional field', () => {
      for (const field of optional) {
        assert.ok(field in full, `${field} missing from the full ${kind} sample`);
      }
    });

    it('refuses a missing required field, and accepts a missing optional one', () => {
      for (const field of Object.keys(full)) {
        const node = copy(full);
        delete node[field];
        const result = validateAst(node, { root });
        if (optional.has(field)) {
          assertAccepted(result, `${kind} without optional ${field}`);
        } else {
          assertRefusedAt(result, `/${field}`, `${kind} without ${field}`);
        }
      }
    });

    it('treats an optional field set to undefined as absent, and a required one as missing', () => {
      for (const field of Object.keys(full)) {
        if (field === disc) continue;
        const node = copy(full);
        node[field] = undefined;
        const result = validateAst(node, { root });
        if (optional.has(field)) {
          assertAccepted(result, `${kind} with undefined ${field}`);
        } else {
          assertRefusedAt(result, `/${field}`, `${kind} with undefined ${field}`);
        }
      }
    });

    it('refuses a wrong type for each field', () => {
      for (const [field, value] of Object.entries(full)) {
        if (value === undefined) continue;
        const node = copy(full);
        node[field] = wrongFor(value);
        assertRefusedAt(validateAst(node, { root }), `/${field}`, `${kind} with a wrong ${field}`);
        node[field] = null;
        assertRefusedAt(validateAst(node, { root }), `/${field}`, `${kind} with a null ${field}`);
      }
    });

    it('refuses an unknown extra field', () => {
      const node = copy(full);
      node.extra = 1;
      assertRefusedAt(validateAst(node, { root }), '/extra', `${kind} with an extra field`);
      const other = copy(full);
      other[disc === 'type' ? 'kind' : 'type'] = (full as Record<string, unknown>)[disc];
      assertRefusedAt(validateAst(other, { root }), `/${disc === 'type' ? 'kind' : 'type'}`, `${kind} with both discriminators`);
    });

    it('refuses a non-plain value in each field', () => {
      for (const [field, value] of Object.entries(full)) {
        if (value === undefined) continue;
        for (const mimic of [callableMimic(value), instanceMimic(value)]) {
          const node = copy(full);
          node[field] = mimic;
          assertRefusedAt(validateAst(node, { root }), `/${field}`, `${kind} with a non-plain ${field}`);
        }
      }
    });

    it('refuses the node itself as a callable or a class instance', () => {
      assertRefusedAt(validateAst(callableMimic(full), { root }), '', `${kind} as a callable`);
      assertRefusedAt(validateAst(instanceMimic(full), { root }), '', `${kind} as an instance`);
    });

    it('refuses the node under the other root', () => {
      const other: Root = root === 'expr' ? 'typeExpr' : 'expr';
      assertRefusedAt(validateAst(full, { root: other }), '', `${kind} as a ${other}`);
    });

    for (const bad of samples.invalid) {
      it(`refuses ${bad.why}`, () => {
        assertRefusedAt(validateAst(bad.value, { root }), bad.path, `${kind}: ${bad.why}`);
      });
    }
  });
}

describe('AST validator - roots and discriminators', () => {
  it('validates an expression by default', () => {
    assertAccepted(validateAst({ type: 'null' }), 'null');
    assertRefusedAt(validateAst({ kind: 'type_ref', name: 'Int' }), '', 'a type expression at the default root');
  });

  it('refuses an unknown node type, a missing one, and a non-string one', () => {
    assertRefusedAt(validateAst({ type: 'foo' }), '/type', 'unknown type');
    assertRefusedAt(validateAst({}), '/type', 'missing type');
    assertRefusedAt(validateAst({ type: 1 }), '/type', 'numeric type');
    assertRefusedAt(validateAst({ kind: 'foo' }, { root: 'typeExpr' }), '/kind', 'unknown kind');
  });

  it('does not take a node type from the prototype chain', () => {
    for (const name of ['__proto__', 'constructor', 'toString', 'hasOwnProperty']) {
      assertRefusedAt(validateAst({ type: name }), '/type', `type ${name}`);
      assertRefusedAt(validateAst({ kind: name }, { root: 'typeExpr' }), '/kind', `kind ${name}`);
    }
    const inherited = Object.create({ type: 'null' });
    assertRefusedAt(validateAst(inherited), '', 'inherited type');
  });

  it('refuses non-object roots', () => {
    for (const value of [undefined, null, 1, 'x', true, [], Symbol('x'), BigInt(1), () => 1]) {
      assertRefusedAt(validateAst(value), '', `root ${String(typeof value)}`);
    }
  });
});

describe('AST validator - plain data only', () => {
  it('accepts null-prototype objects and arrays of null-prototype objects', () => {
    const node = Object.assign(Object.create(null), {
      type: 'array',
      elements: [Object.assign(Object.create(null), { type: 'null' })],
    });
    assertAccepted(validateAst(node), 'null-prototype nodes');
  });

  it('refuses a getter without invoking it', () => {
    let calls = 0;
    const node = { type: 'string' } as Record<string, unknown>;
    Object.defineProperty(node, 'value', { get: () => { calls++; return 'x'; }, enumerable: true });
    assertRefusedAt(validateAst(node), '/value', 'getter');
    assert.strictEqual(calls, 0, 'the getter must not run');
  });

  it('refuses a setter-only property', () => {
    const node = { type: 'string', value: 'x' } as Record<string, unknown>;
    Object.defineProperty(node, 'loc', { set: () => undefined, enumerable: true });
    assertRefusedAt(validateAst(node), '/loc', 'setter');
  });

  it('refuses a non-enumerable property', () => {
    const node = { type: 'string' } as Record<string, unknown>;
    Object.defineProperty(node, 'value', { value: 'x', enumerable: false });
    assertRefusedAt(validateAst(node), '/value', 'non-enumerable');
  });

  it('refuses a symbol-keyed property', () => {
    const node = { type: 'string', value: 'x', [Symbol('s')]: 1 };
    assertRefusedAt(validateAst(node), '', 'symbol key');
  });

  it('refuses Date, Map, Set, RegExp and boxed values as nodes', () => {
    for (const value of [new Date(0), new Map(), new Set(), /x/, Object('s'), Object(1)]) {
      assertRefusedAt(validateAst(value), '', String(value));
      assertRefusedAt(validateAst({ type: 'array', elements: [value] }), '/elements/0', `element ${String(value)}`);
    }
  });

  it('refuses a Map standing for an object', () => {
    const map = new Map<string, unknown>([['type', 'null']]);
    assertRefusedAt(validateAst(map), '', 'map');
  });

  it('refuses an object with a custom prototype', () => {
    const node = Object.create({ inherited: true });
    node.type = 'null';
    assertRefusedAt(validateAst(node), '', 'custom prototype');
  });

  it('refuses an array subclass, an array with extra properties, and a holey array', () => {
    class MyArray<T> extends Array<T> {}
    const sub = MyArray.from([{ type: 'null' }]);
    assertRefusedAt(validateAst({ type: 'array', elements: sub }), '/elements', 'array subclass');

    const extra: unknown[] = [{ type: 'null' }];
    (extra as unknown as Record<string, unknown>).foo = 1;
    assertRefusedAt(validateAst({ type: 'array', elements: extra }), '/elements', 'array with extra property');

    const holey = new Array(2);
    holey[1] = { type: 'null' };
    assertRefusedAt(validateAst({ type: 'array', elements: holey }), '/elements', 'holey array');
  });

  it('refuses an array element that is a getter, without invoking it', () => {
    let calls = 0;
    const elements: unknown[] = [];
    Object.defineProperty(elements, '0', { get: () => { calls++; return { type: 'null' }; }, enumerable: true, configurable: true });
    assertRefusedAt(validateAst({ type: 'array', elements }), '/elements', 'array getter');
    assert.strictEqual(calls, 0);
  });

  it('refuses an array with a symbol-keyed property', () => {
    const elements: unknown[] = [{ type: 'null' }];
    (elements as unknown as Record<symbol, unknown>)[Symbol('s')] = 1;
    assertRefusedAt(validateAst({ type: 'array', elements }), '/elements', 'array symbol key');
  });
});

describe('AST validator - closed schemas', () => {
  it('refuses unknown keys on nested records', () => {
    const loc = { line: 1, column: 1, extra: true };
    assertRefusedAt(validateAst({ type: 'null', loc }), '/loc/extra', 'extra loc key');
    const prop = { key: 'a', typeExpr: { kind: 'type_ref', name: 'Int' }, extra: true };
    assertRefusedAt(validateAst({ kind: 'type_schema', properties: [prop] }, { root: 'typeExpr' }), '/properties/0/extra', 'extra schema property key');
  });

  it('refuses a __proto__ own key', () => {
    const node = JSON.parse('{"type":"null","__proto__":{"x":1}}');
    assertRefusedAt(validateAst(node), '/__proto__', '__proto__ own key');
  });

  it('accepts a loc with and without a file, and refuses a non-number line', () => {
    assertAccepted(validateAst({ type: 'null', loc: { line: 1, column: 1 } }), 'loc');
    assertAccepted(validateAst({ type: 'null', loc: { line: 1, column: 1, file: 'f' } }), 'loc with file');
    assertRefusedAt(validateAst({ type: 'null', loc: { line: 1 } }), '/loc/column', 'loc without column');
    assertRefusedAt(validateAst({ type: 'null', loc: { line: 1, column: 1, file: 1 } }), '/loc/file', 'numeric file');
  });
});

describe('AST validator - paths', () => {
  it('reports a JSON-pointer path to a deep failure', () => {
    const node = ast.functionCall('f', [ast.literal(1), ast.binary('+', ast.variable('x'), { type: 'literal', value: 'no' } as never)]);
    const result = validateAst(node);
    assert.strictEqual(result.ok, false);
    if (result.ok) return;
    assert.deepStrictEqual(result.errors.map((e) => e.path), ['/args/1/right/value']);
  });

  it('escapes ~ and / in keys', () => {
    const result = validateAst({ type: 'null', 'a/b~c': 1 });
    assert.strictEqual(result.ok, false);
    if (result.ok) return;
    assert.deepStrictEqual(result.errors.map((e) => e.path), ['/a~1b~0c']);
  });

  it('reports every error, in document order', () => {
    const result = validateAst({ type: 'binary', operator: '?', left: { type: 'nope' }, right: 1 });
    assert.strictEqual(result.ok, false);
    if (result.ok) return;
    assert.deepStrictEqual(result.errors.map((e) => e.path), ['/operator', '/left/type', '/right']);
  });

  it('caps the number of errors reported', () => {
    const elements = Array.from({ length: 10_000 }, () => 1);
    const result = validateAst({ type: 'array', elements });
    assert.strictEqual(result.ok, false);
    if (result.ok) return;
    assert.ok(result.errors.length <= 100, `got ${result.errors.length} errors`);
  });

  it('carries no stack trace or exception: errors are plain data', () => {
    const result = validateAst({ type: 'nope' });
    assert.strictEqual(result.ok, false);
    if (result.ok) return;
    for (const e of result.errors) {
      assert.deepStrictEqual(Object.keys(e).sort(), ['path', 'reason']);
    }
  });
});

describe('AST validator - size limit and iterative walk', () => {
  function chain(depth: number): unknown {
    let node: unknown = { type: 'null' };
    for (let i = 0; i < depth; i++) node = { type: 'unary', operator: '!', operand: node };
    return node;
  }

  it('documents a sensible default limit', () => {
    assert.strictEqual(typeof DEFAULT_MAX_VALUES, 'number');
    assert.ok(DEFAULT_MAX_VALUES >= 100_000 && DEFAULT_MAX_VALUES <= 10_000_000);
  });

  it('walks a tree far deeper than the call stack without overflowing', () => {
    assertAccepted(validateAst(chain(200_000), { maxValues: 1_000_000 }), 'deep chain');
  });

  it('refuses a value larger than the limit', () => {
    assertAccepted(validateAst(chain(10), { maxValues: 1_000 }), 'small chain');
    const result = validateAst(chain(1_000), { maxValues: 1_000 });
    assert.strictEqual(result.ok, false);
    if (result.ok) return;
    assert.strictEqual(result.errors.length, 1);
    assert.match(result.errors[0].reason, /limit/);
  });

  it('refuses a huge array up front, before walking it', () => {
    const elements = new Array(DEFAULT_MAX_VALUES + 1).fill(0);
    const result = validateAst({ type: 'array', elements });
    assert.strictEqual(result.ok, false);
    if (result.ok) return;
    assert.match(result.errors[0].reason, /limit/);
  });

  it('terminates on a cyclic value', () => {
    const node: Record<string, unknown> = { type: 'unary', operator: '!' };
    node.operand = node;
    const result = validateAst(node);
    assert.strictEqual(result.ok, false);
    if (result.ok) return;
    assert.match(result.errors[0].reason, /limit/);
  });

  it('accepts a shared subtree (a DAG is still a tree of values)', () => {
    const shared = ast.variable('x');
    assertAccepted(validateAst(ast.binary('+', shared, shared)), 'shared subtree');
  });
});

describe('AST validator - the factory and the parser produce valid ASTs', () => {
  it('accepts what the AST factory builds', () => {
    const t = ast.typeDef('P', ast.typeSchema([{ key: 'a', typeExpr: ast.typeRef('Int') }]), ast.variable('x'));
    assertAccepted(validateAst(t), 'typeDef with a schema built by the factory');
    const g = ast.guardExpr([{ condition: ast.literal(true) }], ast.nullLiteral(), 'check');
    assertAccepted(validateAst(g), 'guard');
    assertAccepted(validateAst(ast.unionType([ast.typeRef('Int'), ast.arrayType(ast.typeRef('String'))]), { root: 'typeExpr' }), 'union');
  });

  it('accepts what the parser produces for every fixture line, with and without locations', () => {
    const fixtures = join(__dirname, '../../../test/fixtures');
    const files: string[] = [];
    const dirs = [fixtures];
    while (dirs.length > 0) {
      const dir = dirs.pop()!;
      for (const entry of readdirSync(dir)) {
        const path = join(dir, entry);
        if (statSync(path).isDirectory()) dirs.push(path);
        else if (entry.endsWith('.elo')) files.push(path);
      }
    }
    let parsed = 0;
    for (const file of files) {
      const lines = readFileSync(file, 'utf-8').split('\n');
      lines.forEach((line, i) => {
        if (line.trim() === '' || line.trim().startsWith('#')) return;
        for (const locations of [false, true]) {
          let tree: unknown;
          try {
            tree = parse(line, { locations, file: locations ? file : undefined });
          } catch {
            return; // headers, imports and refusal fixtures are not single expressions
          }
          parsed++;
          assertAccepted(validateAst(tree), `${file}:${i + 1} (locations: ${locations})`);
        }
      });
    }
    assert.ok(parsed > 1_000, `only ${parsed} lines parsed`);
  });
});

/**
 * Rules beyond the field types: identifiers, numbers, minimum sizes, unique
 * names and cross-field invariants. Each one is a fact the factories or the
 * parser already enforce (or that a downstream emitter depends on), so that a
 * value violating it cannot reach an emitter at all.
 */
describe('AST validator - identifiers, numbers, sizes and invariants', () => {
  const lit = (value: number, isFloat?: boolean): ast.Expr =>
    isFloat === undefined ? { type: 'literal', value } : { type: 'literal', value, isFloat };
  const v = (name: string): ast.Expr => ({ type: 'variable', name });
  const check = (node: unknown) => validateAst(node);

  describe('identifiers are identifiers', () => {
    for (const bad of ['a-b', '1x', '', 'a b', 'é', 'a.b']) {
      it(`refuses the variable name ${JSON.stringify(bad)}`, () => {
        assertRefusedAt(check(v(bad)), '/name', `variable ${JSON.stringify(bad)}`);
      });
    }
    it('accepts identifiers, including a lone underscore and upper case', () => {
      assertAccepted(check(v('_')), 'the input `_`');
      assertAccepted(check(v('Name_2')), 'a mixed-case identifier');
    });
    it('refuses a non-identifier let name, lambda parameter and member property', () => {
      const letBad: ast.Expr = { type: 'let', bindings: [{ name: 'a-b', value: lit(1) }], body: v('x') };
      assertRefusedAt(check(letBad), '/bindings/0/name', 'let name');
      const lambdaBad: ast.Expr = { type: 'lambda', params: ['1x'], body: v('x') };
      assertRefusedAt(check(lambdaBad), '/params/0', 'lambda parameter');
      const member: ast.Expr = { type: 'member_access', object: v('x'), property: 'a b' };
      assertRefusedAt(check(member), '/property', 'member property');
    });
    it('refuses a non-identifier datapath segment, and a bad index', () => {
      assertRefusedAt(check({ type: 'datapath', segments: ['a b'] }), '/segments/0', 'datapath name');
      assertRefusedAt(check({ type: 'datapath', segments: [-1] }), '/segments/0', 'negative index');
      assertRefusedAt(check({ type: 'datapath', segments: [1.5] }), '/segments/0', 'fractional index');
      assertAccepted(check({ type: 'datapath', segments: ['name', 0] }), 'a name then an index');
    });
  });

  describe('numbers are what they are declared to be', () => {
    it('refuses a non-integer literal marked as not a float', () => {
      assertRefusedAt(check(lit(1.5, false)), '/value', 'a 1.5 marked not a float');
      assertAccepted(check(lit(1.5)), 'a 1.5 with no mark');
      assertAccepted(check(lit(1.5, true)), 'a float literal');
      assertAccepted(check(lit(2, false)), 'an integer literal');
      assertAccepted(check(lit(2, true)), 'an integer marked a float, which is how 2.0 is written');
    });
    it('refuses a location line or column below 1, or fractional', () => {
      const at = (loc: unknown): ast.Expr => ({ type: 'null', loc } as ast.Expr);
      assertRefusedAt(check(at({ line: 0, column: 1 })), '/loc/line', 'line 0');
      assertRefusedAt(check(at({ line: 1, column: 1.5 })), '/loc/column', 'fractional column');
      assertAccepted(check(at({ line: 1, column: 1 })), 'line 1, column 1');
    });
  });

  describe('minimum sizes', () => {
    it('refuses an empty let, typedef or guard, a one-entry alternative, union or datapath', () => {
      assertRefusedAt(check({ type: 'let', bindings: [], body: lit(1) }), '/bindings', 'empty let');
      assertRefusedAt(check({ type: 'typedef', definitions: [], body: lit(1) }), '/definitions', 'empty typedef');
      assertRefusedAt(
        check({ type: 'guard', constraints: [], body: lit(1), guardType: 'guard' }),
        '/constraints', 'empty guard',
      );
      assertRefusedAt(
        check({ type: 'alternative', alternatives: [lit(1)] }), '/alternatives', 'one alternative',
      );
      assertRefusedAt(check({ type: 'datapath', segments: [] }), '/segments', 'empty datapath');
      assertRefusedAt(
        validateAst({ kind: 'union_type', types: [{ kind: 'type_ref', name: 'Int' }] }, { root: 'typeExpr' }),
        '/types', 'one-member union',
      );
    });
    it('still accepts the smallest valid sizes', () => {
      assertAccepted(check({ type: 'alternative', alternatives: [lit(1), lit(2)] }), 'two alternatives');
      assertAccepted(check({ type: 'datapath', segments: ['a'] }), 'one segment');
      assertAccepted(check({ type: 'let', bindings: [{ name: 'x', value: lit(1) }], body: v('x') }), 'one binding');
    });
  });

  describe('a let binds each name once', () => {
    it('refuses two bindings of one name in the same let', () => {
      const dup: ast.Expr = {
        type: 'let', bindings: [{ name: 'x', value: lit(1) }, { name: 'x', value: lit(2) }], body: v('x'),
      };
      assertRefusedAt(check(dup), '/bindings/1/name', 'a duplicate let name');
    });
    it('accepts the same name in nested lets, which is shadowing', () => {
      const shadow: ast.Expr = {
        type: 'let',
        bindings: [{ name: 'x', value: lit(1) }],
        body: { type: 'let', bindings: [{ name: 'x', value: lit(2) }], body: v('x') },
      };
      assertAccepted(check(shadow), 'a shadowing let');
    });
  });
});
