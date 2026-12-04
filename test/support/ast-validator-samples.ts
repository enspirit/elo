/**
 * Samples for the AST validator, one entry per AST node kind.
 *
 * The table is a mapped type over every kind the types in `src/ast.ts`
 * declare, so adding a node kind there without samples here fails `tsc` —
 * and `npm run build` with it. The kinds are derived from the unions, not
 * listed: `Expr['type']` for expressions and `TypeExpr['kind']` for type
 * expressions.
 *
 * `valid[0]` is the *full* sample: it carries every optional field, so the
 * generic tests can mutate each field the type declares. `optionalFields`
 * is a mapped type over the optional keys, so it is exhaustive too.
 */
import type { Expr, TypeExpr } from '../../src/ast';

export type ExprKind = Expr['type'];
export type TypeExprKind = TypeExpr['kind'];
export type AstKind = ExprKind | TypeExprKind;

export type NodeOf<K extends AstKind> =
  K extends ExprKind ? Extract<Expr, { type: K }> : Extract<TypeExpr, { kind: K }>;

type OptionalKeys<T> = { [K in keyof T]-?: {} extends Pick<T, K> ? K : never }[keyof T];

/** A value the validator must refuse, and where it must say the problem is. */
export interface InvalidSample {
  readonly why: string;
  readonly value: unknown;
  readonly path: string;
}

export interface KindSamples<N> {
  /** Accepted nodes. The first one has every optional field present. */
  readonly valid: readonly [N, ...N[]];
  /** The optional fields of the node, exhaustively. */
  readonly optionalFields: { readonly [K in OptionalKeys<N>]: true };
  /** Kind-specific refusals the generic mutations would not produce. */
  readonly invalid: readonly [InvalidSample, ...InvalidSample[]];
}

const LOC = { line: 1, column: 2, file: 'a.elo' };
const ONE = { type: 'literal', value: 1 } as const;
const X = { type: 'variable', name: 'x' } as const;
const INT = { kind: 'type_ref', name: 'Int' } as const;
const STR = { kind: 'type_ref', name: 'String' } as const;

export const AST_SAMPLES: { readonly [K in AstKind]: KindSamples<NodeOf<K>> } = {
  literal: {
    valid: [
      { type: 'literal', value: 1.5, isFloat: true, loc: LOC },
      { type: 'literal', value: true },
      { type: 'literal', value: -0 },
    ],
    optionalFields: { isFloat: true, loc: true },
    invalid: [
      { why: 'NaN', value: { type: 'literal', value: NaN }, path: '/value' },
      { why: 'Infinity', value: { type: 'literal', value: Infinity }, path: '/value' },
      { why: 'a string value', value: { type: 'literal', value: '1' }, path: '/value' },
      { why: 'a bigint value', value: { type: 'literal', value: BigInt(1) }, path: '/value' },
      { why: 'a boxed number', value: { type: 'literal', value: Object(1) }, path: '/value' },
      { why: 'a null isFloat', value: { type: 'literal', value: 1, isFloat: null }, path: '/isFloat' },
    ],
  },
  null: {
    valid: [{ type: 'null', loc: LOC }, { type: 'null' }],
    optionalFields: { loc: true },
    invalid: [
      { why: 'a value field', value: { type: 'null', value: null }, path: '/value' },
    ],
  },
  string: {
    valid: [{ type: 'string', value: 'hi', loc: LOC }, { type: 'string', value: '' }],
    optionalFields: { loc: true },
    invalid: [
      { why: 'a boxed string', value: { type: 'string', value: Object('x') }, path: '/value' },
      { why: 'a symbol value', value: { type: 'string', value: Symbol('x') }, path: '/value' },
    ],
  },
  date: {
    valid: [{ type: 'date', value: '2024-01-01', loc: LOC }],
    optionalFields: { loc: true },
    invalid: [
      { why: 'a Date object', value: { type: 'date', value: new Date(0) }, path: '/value' },
    ],
  },
  datetime: {
    valid: [{ type: 'datetime', value: '2024-01-01T00:00:00Z', loc: LOC }],
    optionalFields: { loc: true },
    invalid: [
      { why: 'a Date object', value: { type: 'datetime', value: new Date(0) }, path: '/value' },
    ],
  },
  duration: {
    valid: [{ type: 'duration', value: 'P1D', loc: LOC }],
    optionalFields: { loc: true },
    invalid: [
      { why: 'a number value', value: { type: 'duration', value: 86400 }, path: '/value' },
    ],
  },
  temporal_keyword: {
    valid: [
      { type: 'temporal_keyword', keyword: 'NOW', loc: LOC },
      { type: 'temporal_keyword', keyword: 'EOT' },
    ],
    optionalFields: { loc: true },
    invalid: [
      { why: 'an unknown keyword', value: { type: 'temporal_keyword', keyword: 'LATER' }, path: '/keyword' },
      { why: 'a lowercase keyword', value: { type: 'temporal_keyword', keyword: 'now' }, path: '/keyword' },
    ],
  },
  variable: {
    valid: [{ type: 'variable', name: 'x', loc: LOC }],
    optionalFields: { loc: true },
    invalid: [
      { why: 'a missing name', value: { type: 'variable' }, path: '/name' },
    ],
  },
  binary: {
    valid: [
      { type: 'binary', operator: '+', left: ONE, right: X, loc: LOC },
      { type: 'binary', operator: '||', left: ONE, right: ONE },
    ],
    optionalFields: { loc: true },
    invalid: [
      { why: 'an unknown operator', value: { type: 'binary', operator: '**', left: ONE, right: ONE }, path: '/operator' },
      { why: 'a bad operand', value: { type: 'binary', operator: '+', left: ONE, right: { type: 'literal' } }, path: '/right/value' },
      { why: 'a type expression as operand', value: { type: 'binary', operator: '+', left: INT, right: ONE }, path: '/left/type' },
    ],
  },
  unary: {
    valid: [{ type: 'unary', operator: '!', operand: X, loc: LOC }],
    optionalFields: { loc: true },
    invalid: [
      { why: 'a binary operator', value: { type: 'unary', operator: '*', operand: ONE }, path: '/operator' },
    ],
  },
  function_call: {
    valid: [
      { type: 'function_call', name: 'abs', args: [ONE, X], loc: LOC },
      { type: 'function_call', name: 'now', args: [] },
    ],
    optionalFields: { loc: true },
    invalid: [
      { why: 'a bad argument', value: { type: 'function_call', name: 'f', args: [ONE, 2] }, path: '/args/1' },
      { why: 'an array-like object as args', value: { type: 'function_call', name: 'f', args: { 0: ONE, length: 1 } }, path: '/args' },
    ],
  },
  member_access: {
    valid: [{ type: 'member_access', object: X, property: 'name', loc: LOC }],
    optionalFields: { loc: true },
    invalid: [
      { why: 'a numeric property', value: { type: 'member_access', object: X, property: 0 }, path: '/property' },
    ],
  },
  let: {
    valid: [
      { type: 'let', bindings: [{ name: 'x', value: ONE, loc: LOC }], body: X, loc: LOC },
      { type: 'let', bindings: [{ name: 'x', value: ONE }, { name: 'y', value: X }], body: X },
    ],
    optionalFields: { loc: true },
    invalid: [
      { why: 'a binding without a value', value: { type: 'let', bindings: [{ name: 'x' }], body: X }, path: '/bindings/0/value' },
      { why: 'a binding with an extra key', value: { type: 'let', bindings: [{ name: 'x', value: ONE, type: 'literal' }], body: X }, path: '/bindings/0/type' },
      { why: 'a binding with a bad loc', value: { type: 'let', bindings: [{ name: 'x', value: ONE, loc: { line: '1', column: 1 } }], body: X }, path: '/bindings/0/loc/line' },
    ],
  },
  if: {
    valid: [{ type: 'if', condition: ONE, then: X, else: ONE, loc: LOC }],
    optionalFields: { loc: true },
    invalid: [
      { why: 'a missing else', value: { type: 'if', condition: ONE, then: X }, path: '/else' },
    ],
  },
  lambda: {
    valid: [
      { type: 'lambda', params: ['x', 'y'], body: X, loc: LOC },
      { type: 'lambda', params: [], body: ONE },
    ],
    optionalFields: { loc: true },
    invalid: [
      { why: 'a non-string param', value: { type: 'lambda', params: ['x', 1], body: X }, path: '/params/1' },
      { why: 'a holey params array', value: { type: 'lambda', params: ['x', , 'z'], body: X }, path: '/params' },
    ],
  },
  object: {
    valid: [
      { type: 'object', properties: [{ key: 'a', value: ONE }], loc: LOC },
      { type: 'object', properties: [] },
    ],
    optionalFields: { loc: true },
    invalid: [
      { why: 'a property with a loc (not Located)', value: { type: 'object', properties: [{ key: 'a', value: ONE, loc: LOC }] }, path: '/properties/0/loc' },
      { why: 'a property with a numeric key', value: { type: 'object', properties: [{ key: 1, value: ONE }] }, path: '/properties/0/key' },
    ],
  },
  array: {
    valid: [{ type: 'array', elements: [ONE, X], loc: LOC }, { type: 'array', elements: [] }],
    optionalFields: { loc: true },
    invalid: [
      { why: 'a null element', value: { type: 'array', elements: [null] }, path: '/elements/0' },
    ],
  },
  alternative: {
    valid: [{ type: 'alternative', alternatives: [X, ONE], loc: LOC }],
    optionalFields: { loc: true },
    invalid: [
      { why: 'a bad alternative', value: { type: 'alternative', alternatives: [X, { type: 'nope' }] }, path: '/alternatives/1/type' },
    ],
  },
  apply: {
    valid: [{ type: 'apply', fn: X, args: [ONE], loc: LOC }],
    optionalFields: { loc: true },
    invalid: [
      { why: 'a string fn', value: { type: 'apply', fn: 'f', args: [] }, path: '/fn' },
    ],
  },
  datapath: {
    valid: [{ type: 'datapath', segments: ['items', 0, 'name'], loc: LOC }],
    optionalFields: { loc: true },
    invalid: [
      { why: 'a boolean segment', value: { type: 'datapath', segments: ['a', true] }, path: '/segments/1' },
      { why: 'a NaN segment', value: { type: 'datapath', segments: [NaN] }, path: '/segments/0' },
    ],
  },
  typedef: {
    valid: [
      { type: 'typedef', definitions: [{ name: 'P', typeExpr: INT, loc: LOC }], body: X, loc: LOC },
    ],
    optionalFields: { loc: true },
    invalid: [
      { why: 'an expression as typeExpr', value: { type: 'typedef', definitions: [{ name: 'P', typeExpr: ONE }], body: X }, path: '/definitions/0/typeExpr/kind' },
      { why: 'a type expression as body', value: { type: 'typedef', definitions: [{ name: 'P', typeExpr: INT }], body: INT }, path: '/body/type' },
    ],
  },
  guard: {
    valid: [
      { type: 'guard', constraints: [{ label: 'positive', condition: X }], body: X, guardType: 'check', loc: LOC },
      { type: 'guard', constraints: [{ condition: ONE }], body: X, guardType: 'guard' },
    ],
    optionalFields: { loc: true },
    invalid: [
      { why: 'an unknown guardType', value: { type: 'guard', constraints: [{ condition: ONE }], body: X, guardType: 'assert' }, path: '/guardType' },
      { why: 'a numeric label', value: { type: 'guard', constraints: [{ label: 1, condition: ONE }], body: X, guardType: 'guard' }, path: '/constraints/0/label' },
    ],
  },
  type_ref: {
    valid: [{ kind: 'type_ref', name: 'Int' }],
    optionalFields: {},
    invalid: [
      { why: 'a loc (TypeRef is not Located)', value: { kind: 'type_ref', name: 'Int', loc: LOC }, path: '/loc' },
      { why: 'a type discriminator instead of kind', value: { type: 'type_ref', name: 'Int' }, path: '/kind' },
    ],
  },
  type_schema: {
    valid: [
      { kind: 'type_schema', properties: [{ key: 'a', typeExpr: INT, optional: true }], extras: STR },
      { kind: 'type_schema', properties: [{ key: 'a', typeExpr: INT }], extras: 'ignored' },
      { kind: 'type_schema', properties: [], extras: 'closed' },
      { kind: 'type_schema', properties: [] },
      // What the `typeSchema` factory builds when no extras are given.
      { kind: 'type_schema', properties: [], extras: undefined },
    ],
    optionalFields: { extras: true },
    invalid: [
      { why: 'an unknown extras mode', value: { kind: 'type_schema', properties: [], extras: 'open' }, path: '/extras' },
      { why: 'an expression as extras', value: { kind: 'type_schema', properties: [], extras: ONE }, path: '/extras/kind' },
      { why: 'a property with a string optional', value: { kind: 'type_schema', properties: [{ key: 'a', typeExpr: INT, optional: 'yes' }] }, path: '/properties/0/optional' },
    ],
  },
  subtype_constraint: {
    valid: [
      { kind: 'subtype_constraint', baseType: INT, variable: 'i', constraints: [{ label: 'positive', condition: X }] },
    ],
    optionalFields: {},
    invalid: [
      { why: 'a constraint without a condition', value: { kind: 'subtype_constraint', baseType: INT, variable: 'i', constraints: [{ label: 'x' }] }, path: '/constraints/0/condition' },
    ],
  },
  array_type: {
    valid: [{ kind: 'array_type', elementType: { kind: 'array_type', elementType: INT } }],
    optionalFields: {},
    invalid: [
      { why: 'an array as elementType', value: { kind: 'array_type', elementType: [INT] }, path: '/elementType' },
    ],
  },
  union_type: {
    valid: [{ kind: 'union_type', types: [INT, STR] }],
    optionalFields: {},
    invalid: [
      { why: 'an unknown type kind', value: { kind: 'union_type', types: [INT, { kind: 'map_type' }] }, path: '/types/1/kind' },
    ],
  },
};
