/**
 * The AST schema: one entry per node kind and per record of `src/ast.ts`.
 *
 * The tables are mapped types over the kinds the AST unions declare, and each
 * entry is typed field by field against the interface for its kind (see
 * `FieldsSchema` in `spec.ts`). So `tsc` fails when a kind is added to `Expr`
 * or `TypeExpr` without an entry here, when a field is added, removed or
 * retyped, and when a field names a record `RecordTypes` does not know.
 */
import type { Expr, TypeExpr, BinaryOp, UnaryOp, TemporalKeyword, GuardExpr } from '../ast';
import {
  FieldsSchema, RecordName, RecordTypes, Spec, arrayOf, bool, either, expr, ident, index,
  natural, num, oneOfStrings, optional, record, str, typeExpr, typeName,
} from './spec';

/** Expression kinds, from the `type` discriminator of the `Expr` union. */
export type ExprKind = Expr['type'];
/** Type-expression kinds, from the `kind` discriminator of the `TypeExpr` union. */
export type TypeExprKind = TypeExpr['kind'];
export type AstKind = ExprKind | TypeExprKind;

export type ExprNode<K extends ExprKind> = Extract<Expr, { type: K }>;
export type TypeExprNode<K extends TypeExprKind> = Extract<TypeExpr, { kind: K }>;

const loc = optional(record('SourceLocation'));

const binaryOperator: Spec<BinaryOp['operator']> = oneOfStrings(
  '+', '-', '*', '/', '%', '^',
  '<', '>', '<=', '>=', '==', '!=',
  '&&', '||',
);
const unaryOperator: Spec<UnaryOp['operator']> = oneOfStrings('-', '+', '!');
const temporalKeyword: Spec<TemporalKeyword['keyword']> = oneOfStrings(
  'NOW', 'TODAY', 'TOMORROW', 'YESTERDAY',
  'SOD', 'EOD', 'SOW', 'EOW', 'SOM', 'EOM', 'SOQ', 'EOQ', 'SOY', 'EOY',
  'BOT', 'EOT',
);
const guardType: Spec<GuardExpr['guardType']> = oneOfStrings('guard', 'check');

/**
 * A cross-field rule: a node whose fields are each well-typed can still be
 * wrong as a whole. Returns the refusals, each at the field it is about.
 */
export type Invariant = (fields: ReadonlyMap<string, unknown>) => { field: string; reason: string }[];

/**
 * Rules over several fields of one node. Each guards its own reads, since it
 * runs before the fields are checked and sees whatever the value holds.
 */
export const INVARIANTS: { readonly [K in ExprKind]?: Invariant } = {
  // A non-integer is a float whatever its mark, so the only contradiction is a
  // non-integer marked as not a float. (An integer marked a float is the one
  // way to write `1.0`, and is fine.)
  literal: (fields) => {
    const value = fields.get('value');
    const isFloat = fields.get('isFloat');
    if (typeof value === 'number' && Number.isFinite(value) && isFloat === false && !Number.isInteger(value)) {
      return [{ field: 'value', reason: 'a non-integer literal cannot be marked not a float' }];
    }
    return [];
  },
};

export const EXPR_SCHEMAS: { readonly [K in ExprKind]: FieldsSchema<ExprNode<K>, 'type'> } = {
  literal: { value: either(num, bool), isFloat: optional(bool), loc },
  null: { loc },
  string: { value: str, loc },
  date: { value: str, loc },
  datetime: { value: str, loc },
  duration: { value: str, loc },
  temporal_keyword: { keyword: temporalKeyword, loc },
  variable: { name: ident, loc },
  binary: { operator: binaryOperator, left: expr, right: expr, loc },
  unary: { operator: unaryOperator, operand: expr, loc },
  function_call: { name: ident, args: arrayOf(expr), loc },
  member_access: { object: expr, property: ident, loc },
  let: { bindings: arrayOf(record('LetBinding'), { minItems: 1, uniqueBy: 'name' }), body: expr, loc },
  if: { condition: expr, then: expr, else: expr, loc },
  lambda: { params: arrayOf(ident), body: expr, loc },
  object: { properties: arrayOf(record('ObjectProperty')), loc },
  array: { elements: arrayOf(expr), loc },
  alternative: { alternatives: arrayOf(expr, { minItems: 2 }), loc },
  apply: { fn: expr, args: arrayOf(expr), loc },
  datapath: { segments: arrayOf(either(ident, index), { minItems: 1 }), loc },
  typedef: { definitions: arrayOf(record('TypeBinding'), { minItems: 1, uniqueBy: 'name' }), body: expr, loc },
  guard: { constraints: arrayOf(record('Constraint'), { minItems: 1 }), body: expr, guardType, loc },
};

export const TYPE_EXPR_SCHEMAS: { readonly [K in TypeExprKind]: FieldsSchema<TypeExprNode<K>, 'kind'> } = {
  type_ref: { name: typeName },
  type_schema: {
    properties: arrayOf(record('TypeSchemaProperty')),
    extras: optional(either(oneOfStrings('closed', 'ignored'), typeExpr)),
  },
  subtype_constraint: { baseType: typeExpr, variable: ident, constraints: arrayOf(record('Constraint')) },
  array_type: { elementType: typeExpr },
  union_type: { types: arrayOf(typeExpr, { minItems: 2 }) },
};

export const RECORD_SCHEMAS: { readonly [R in RecordName]: FieldsSchema<RecordTypes[R], never> } = {
  SourceLocation: { line: natural, column: natural, file: optional(str) },
  LetBinding: { name: ident, value: expr, loc },
  ObjectProperty: { key: ident, value: expr },
  Constraint: { label: optional(str), condition: expr },
  TypeSchemaProperty: { key: ident, typeExpr, optional: optional(bool) },
  TypeBinding: { name: typeName, typeExpr, loc },
};
