/**
 * Intermediate Representation (IR) for Elo
 *
 * The IR is a typed representation of Elo expressions where:
 * - Literals carry their type explicitly
 * - Operators are replaced by typed function calls
 * - Temporal keywords are replaced by function calls
 *
 * This allows target compilers to generate optimal code based on types.
 */
import { ownEntry } from './lookup';

import { Located } from './ast';
import { BUILTIN_TYPES, EloType, Types, arrayOf, branchType, join, objectOf } from './types';

/**
 * IR expression types.
 *
 * Every node may carry the position of the source it came from — the transform
 * copies it off the AST node it came from — so a refusal raised while emitting
 * can say where in the source it is about. Absent unless the parse recorded
 * positions.
 */
export type IRExpr = IRNode & Located;

type IRNode =
  | IRIntLiteral
  | IRFloatLiteral
  | IRBoolLiteral
  | IRNullLiteral
  | IRStringLiteral
  | IRDateLiteral
  | IRDateTimeLiteral
  | IRDurationLiteral
  | IRObjectLiteral
  | IRArrayLiteral
  | IRVariable
  | IRCall
  | IRApply
  | IRLet
  | IRMemberAccess
  | IRIf
  | IRLambda
  | IRAlternative
  | IRDataPath
  | IRTypeDef
  | IRGuard;

/**
 * Integer literal
 */
export interface IRIntLiteral {
  type: 'int_literal';
  value: number;
}

/**
 * Float literal
 */
export interface IRFloatLiteral {
  type: 'float_literal';
  value: number;
}

/**
 * Boolean literal
 */
export interface IRBoolLiteral {
  type: 'bool_literal';
  value: boolean;
}

/**
 * Null literal
 */
export interface IRNullLiteral {
  type: 'null_literal';
}

/**
 * String literal
 */
export interface IRStringLiteral {
  type: 'string_literal';
  value: string;
}

/**
 * Date literal (ISO8601 date)
 */
export interface IRDateLiteral {
  type: 'date_literal';
  value: string;
}

/**
 * DateTime literal (ISO8601 datetime)
 */
export interface IRDateTimeLiteral {
  type: 'datetime_literal';
  value: string;
}

/**
 * Duration literal (ISO8601 duration)
 */
export interface IRDurationLiteral {
  type: 'duration_literal';
  value: string;
}

/**
 * Object literal property
 */
export interface IRObjectProperty {
  key: string;
  value: IRExpr;
}

/**
 * Object literal: {key: value, ...}
 */
export interface IRObjectLiteral {
  type: 'object_literal';
  properties: IRObjectProperty[];
}

/**
 * Array literal: [expr, expr, ...]
 */
export interface IRArrayLiteral {
  type: 'array_literal';
  elements: IRExpr[];
  /**
   * What the elements have in common, or `any` when they have nothing in
   * common and when there are none.
   *
   * `inferType` says `array` for every list, which is all three dynamic
   * targets need. PostgreSQL arrays carry an element type, and it has to come
   * from somewhere for `[]`, which has no element to read it off.
   */
  elementType: EloType;
}

/**
 * Variable reference with inferred type
 */
export interface IRVariable {
  type: 'variable';
  name: string;
  inferredType: EloType;
}

/**
 * Function call (includes operators rewritten as functions)
 *
 * The fn field contains a simple function name (e.g., 'add', 'sub', 'mul')
 * rather than a type-mangled name. The argTypes array provides the types
 * of each argument, allowing compilers to dispatch to the correct implementation.
 */
export interface IRCall {
  type: 'call';
  fn: string;
  args: IRExpr[];
  argTypes: EloType[];
  resultType: EloType;
}

/**
 * Lambda application (calling a lambda stored in a variable)
 *
 * Unlike IRCall which dispatches to stdlib functions, IRApply calls
 * a lambda expression that's been bound to a variable.
 */
export interface IRApply {
  type: 'apply';
  fn: IRExpr;  // The lambda expression or variable holding a lambda
  args: IRExpr[];
  argTypes: EloType[];
  resultType: EloType;
}

/**
 * Let binding
 */
export interface IRLetBinding {
  name: string;
  value: IRExpr;
}

/**
 * Let expression
 */
export interface IRLet {
  type: 'let';
  bindings: IRLetBinding[];
  body: IRExpr;
}

/**
 * Member access (dot notation)
 */
export interface IRMemberAccess {
  type: 'member_access';
  object: IRExpr;
  property: string;
  /**
   * The type of the member, when something knew it.
   *
   * Reading a member of data tells the transform nothing — `inferType` answers
   * `any` for every member access — so this is only ever filled in from the
   * type checker's annotations, where the field belongs to a declared schema.
   */
  inferredType: EloType;
}

/**
 * If expression: if condition then consequent else alternative
 */
export interface IRIf {
  type: 'if';
  condition: IRExpr;
  then: IRExpr;
  else: IRExpr;
}

/**
 * Lambda parameter with inferred type
 */
export interface IRLambdaParam {
  name: string;
  inferredType: EloType;
}

/**
 * Lambda expression: fn( params ~> body )
 */
export interface IRLambda {
  type: 'lambda';
  params: IRLambdaParam[];
  body: IRExpr;
  resultType: EloType;  // Type of the body
}

/**
 * Alternative expression: a | b | c
 * Evaluates alternatives left-to-right, returns first non-null value.
 */
export interface IRAlternative {
  type: 'alternative';
  alternatives: IRExpr[];
  resultType: EloType;
}

/**
 * DataPath literal: .x.y.z or .items.0.name
 * A path for navigating data structures.
 * Segments can be property names (strings) or array indices (numbers).
 */
export interface IRDataPath {
  type: 'datapath';
  segments: (string | number)[];
}

/**
 * IR type expression (used in type definitions)
 */
export type IRTypeExpr = IRTypeRef | IRTypeSchema | IRSubtypeConstraint | IRArrayType | IRUnionType;

/**
 * Reference to a base type
 */
export interface IRTypeRef {
  kind: 'type_ref';
  name: string;  // 'String', 'Int', 'Bool', 'Date', 'Datetime', 'Any'
}

/**
 * Object type schema
 * extras controls handling of extra attributes:
 * - undefined/'closed': extra attributes are not allowed (default)
 * - 'ignored': extra attributes are allowed but not included in output
 * - IRTypeExpr: extra attributes are allowed and must match this type
 */
export interface IRTypeSchema {
  kind: 'type_schema';
  properties: IRTypeSchemaProperty[];
  extras?: 'closed' | 'ignored' | IRTypeExpr;
}

/**
 * A single constraint with optional label (IR version)
 */
export interface IRConstraint {
  label?: string;         // Optional label: 'positive' or 'must be positive'
  condition: IRExpr;      // The constraint expression transformed to IR
}

/**
 * Subtype constraint: Int(i | i > 0) or Int(i | positive: i > 0, even: i % 2 == 0)
 */
export interface IRSubtypeConstraint {
  kind: 'subtype_constraint';
  baseType: IRTypeExpr;
  variable: string;
  constraints: IRConstraint[];  // One or more labeled constraints
}

/**
 * Array type: [Int]
 */
export interface IRArrayType {
  kind: 'array_type';
  elementType: IRTypeExpr;
}

/**
 * Union type: Int|String
 * Tries each type in order, returns first successful parse
 */
export interface IRUnionType {
  kind: 'union_type';
  types: IRTypeExpr[];
}

/**
 * Property in a type schema
 */
export interface IRTypeSchemaProperty {
  key: string;
  typeExpr: IRTypeExpr;
  optional?: boolean;  // true for `name :? Type` syntax
}

/**
 * A type name bound to the parser the name stands for.
 */
export interface IRTypeDefinition {
  name: string;
  typeExpr: IRTypeExpr;
}

/**
 * Type definitions: let Person = { name: String, age: Int }, People = [Person] in body
 *
 * Flat, as `IRLet` is: the compilers emit one declaration per definition in a
 * single scope, which is what the target languages want anyway.
 */
export interface IRTypeDef {
  type: 'typedef';
  definitions: IRTypeDefinition[];
  body: IRExpr;
}

/**
 * Guard expression: guard [label:] condition in body
 * Throws at runtime if condition is false, unless guards are stripped.
 * guardType distinguishes preconditions (guard) from postconditions (check).
 */
export interface IRGuard {
  type: 'guard';
  constraints: IRConstraint[];  // One or more labeled constraints
  body: IRExpr;
  guardType: 'guard' | 'check';  // Semantic distinction for clarity
}

/**
 * Factory functions for creating IR nodes
 */

export function irInt(value: number): IRIntLiteral {
  return { type: 'int_literal', value };
}

export function irFloat(value: number): IRFloatLiteral {
  return { type: 'float_literal', value };
}

export function irBool(value: boolean): IRBoolLiteral {
  return { type: 'bool_literal', value };
}

export function irNull(): IRNullLiteral {
  return { type: 'null_literal' };
}

export function irString(value: string): IRStringLiteral {
  return { type: 'string_literal', value };
}

export function irDate(value: string): IRDateLiteral {
  return { type: 'date_literal', value };
}

export function irDateTime(value: string): IRDateTimeLiteral {
  return { type: 'datetime_literal', value };
}

export function irDuration(value: string): IRDurationLiteral {
  return { type: 'duration_literal', value };
}

export function irObject(properties: IRObjectProperty[]): IRObjectLiteral {
  return { type: 'object_literal', properties };
}

export function irArray(
  elements: IRExpr[],
  elementType: EloType = Types.any
): IRArrayLiteral {
  return { type: 'array_literal', elements, elementType };
}

/**
 * What a list's elements have in common.
 *
 * `null` elements are ignored rather than widening the answer: `[1, null]` is
 * a list of Int that happens to have a hole, and every target represents it
 * that way. Anything else mixed gives `any`.
 */
export function commonElementType(elements: IRExpr[]): EloType {
  let common: EloType | undefined;
  for (const element of elements) {
    const type = inferType(element);
    if (type.kind === 'null') continue;
    if (!common) common = type;
    else if (common.kind !== type.kind) return Types.any;
  }
  return common ?? Types.any;
}

export function irVariable(name: string, inferredType: EloType = Types.any): IRVariable {
  return { type: 'variable', name, inferredType };
}

export function irCall(fn: string, args: IRExpr[], argTypes: EloType[], resultType: EloType = Types.any): IRCall {
  return { type: 'call', fn, args, argTypes, resultType };
}

export function irApply(fn: IRExpr, args: IRExpr[], argTypes: EloType[], resultType: EloType = Types.any): IRApply {
  return { type: 'apply', fn, args, argTypes, resultType };
}

export function irLet(bindings: IRLetBinding[], body: IRExpr): IRLet {
  return { type: 'let', bindings, body };
}

export function irMemberAccess(
  object: IRExpr,
  property: string,
  inferredType: EloType = Types.any
): IRMemberAccess {
  return { type: 'member_access', object, property, inferredType };
}

export function irIf(condition: IRExpr, thenBranch: IRExpr, elseBranch: IRExpr): IRIf {
  return { type: 'if', condition, then: thenBranch, else: elseBranch };
}

export function irLambda(params: IRLambdaParam[], body: IRExpr, resultType: EloType): IRLambda {
  return { type: 'lambda', params, body, resultType };
}

export function irAlternative(alternatives: IRExpr[], resultType: EloType): IRAlternative {
  return { type: 'alternative', alternatives, resultType };
}

export function irDataPath(segments: (string | number)[]): IRDataPath {
  return { type: 'datapath', segments };
}

export function irTypeRef(name: string): IRTypeRef {
  return { kind: 'type_ref', name };
}

export function irTypeSchema(properties: IRTypeSchemaProperty[], extras?: 'closed' | 'ignored' | IRTypeExpr): IRTypeSchema {
  return { kind: 'type_schema', properties, extras };
}

export function irSubtypeConstraint(baseType: IRTypeExpr, variable: string, constraints: IRConstraint[]): IRSubtypeConstraint {
  return { kind: 'subtype_constraint', baseType, variable, constraints };
}

export function irArrayType(elementType: IRTypeExpr): IRArrayType {
  return { kind: 'array_type', elementType };
}

export function irUnionType(types: IRTypeExpr[]): IRUnionType {
  return { kind: 'union_type', types };
}

export function irTypeDef(definitions: IRTypeDefinition[], body: IRExpr): IRTypeDef {
  return { type: 'typedef', definitions, body };
}

export function irGuard(constraints: IRConstraint[], body: IRExpr, guardType: 'guard' | 'check' = 'guard'): IRGuard {
  return { type: 'guard', constraints, body, guardType };
}

/**
 * A number written in the program that is not zero. Dividing by one is the
 * target's own operator; by anything else it is the helper, which refuses
 * zero: the targets answer Infinity, NaN or an error of their own.
 */
export function isNonZeroNumber(ir: IRExpr): boolean {
  return (ir.type === 'int_literal' || ir.type === 'float_literal') && ir.value !== 0;
}

/** A number written in the program. */
export function isNumber(ir: IRExpr): boolean {
  return ir.type === 'int_literal' || ir.type === 'float_literal';
}

/**
 * Infer the type of an IR expression
 */
/**
 * The type a type expression stands for.
 *
 * `let T = { a: Int } in …` says what `T(x)` produces, and the transform walks
 * that expression already — it just used to record only "T is a function" and
 * throw the shape away, so `_ |> T` came out `any` and every read off it with
 * it. This is the shape, so a declared schema is as good as a literal one.
 *
 * `resolve` answers what a *user* type name stands for, since a type
 * definition may build on one declared before it. Unknown names and unknown
 * built-ins are `any` rather than an error: refusing them is the transform's
 * job, and it does it where the name is used.
 *
 * A subtype constraint contributes nothing here on purpose. `Int(i | i > 0)`
 * narrows which *values* are allowed, not which type they have, and the
 * narrowing is enforced at runtime by the emitted parser.
 */
export function typeExprType(
  typeExpr: IRTypeExpr,
  resolve: (name: string) => EloType | undefined
): EloType {
  switch (typeExpr.kind) {
    case 'type_ref':
      return ownEntry(BUILTIN_TYPES, typeExpr.name) ?? resolve(typeExpr.name) ?? Types.any;

    case 'type_schema': {
      const props = typeExpr.properties.map(prop => ({
        key: prop.key,
        type: typeExprType(prop.typeExpr, resolve),
        optional: prop.optional ?? false,
      }));
      const extras =
        typeExpr.extras === undefined || typeof typeExpr.extras === 'string'
          ? typeExpr.extras ?? 'closed'
          : typeExprType(typeExpr.extras, resolve);
      return objectOf(props, extras);
    }

    case 'subtype_constraint':
      return typeExprType(typeExpr.baseType, resolve);

    case 'array_type':
      return arrayOf(typeExprType(typeExpr.elementType, resolve));

    case 'union_type':
      return join(typeExpr.types.map(t => typeExprType(t, resolve)));
  }
}

export function inferType(ir: IRExpr): EloType {
  switch (ir.type) {
    case 'int_literal':
      return Types.int;
    case 'float_literal':
      return Types.float;
    case 'bool_literal':
      return Types.bool;
    case 'null_literal':
      return Types.null;
    case 'string_literal':
      return Types.string;
    case 'date_literal':
      return Types.date;
    case 'datetime_literal':
      return Types.datetime;
    case 'duration_literal':
      return Types.duration;
    case 'object_literal':
      // The shape is right here, so an object written in place knows it. What
      // a read off it produces then comes from the type rather than from
      // whatever the read sits next to.
      return objectOf(
        ir.properties.map(p => ({ key: p.key, type: inferType(p.value), optional: false }))
      );
    case 'array_literal':
      return ir.elementType.kind === 'any' ? Types.array : arrayOf(ir.elementType);
    case 'variable':
      return ir.inferredType;
    case 'call':
      return ir.resultType;
    case 'apply':
      return ir.resultType;
    case 'let':
      return inferType(ir.body);
    case 'member_access':
      return ir.inferredType;
    case 'if':
      return branchType([inferType(ir.then), inferType(ir.else)]);
    case 'lambda':
      return Types.fn;
    case 'alternative':
      return ir.resultType;
    case 'datapath':
      return Types.fn;  // DataPath is a function that takes data and returns a value

    case 'typedef':
      return inferType(ir.body);

    case 'guard':
      return inferType(ir.body);
  }
}

/**
 * Check if an IR expression uses the input variable `_` as a free variable.
 * This is used to determine if the compiled output needs to be wrapped
 * as a function taking `_` as a parameter.
 */
export function usesInput(ir: IRExpr): boolean {
  return readsInput(ir, false);
}

/** `shadowed` says that a binding around `ir` is named `_`, so `_` is not the input. */
function readsInput(ir: IRExpr, shadowed: boolean): boolean {
  switch (ir.type) {
    case 'int_literal':
    case 'float_literal':
    case 'bool_literal':
    case 'null_literal':
    case 'string_literal':
    case 'date_literal':
    case 'datetime_literal':
    case 'duration_literal':
      return false;

    case 'variable':
      return ir.name === '_' && !shadowed;

    case 'object_literal':
      return ir.properties.some(p => readsInput(p.value, shadowed));

    case 'array_literal':
      return ir.elements.some(e => readsInput(e, shadowed));

    case 'member_access':
      return readsInput(ir.object, shadowed);

    case 'call':
      return ir.args.some(arg => readsInput(arg, shadowed));

    case 'apply':
      return readsInput(ir.fn, shadowed) || ir.args.some(arg => readsInput(arg, shadowed));

    case 'let': {
      // Check binding values with current bound vars
      const bindingsUseInput = ir.bindings.some(b => readsInput(b.value, shadowed));
      // Add bound names for body check
      const newBound = shadowed || ir.bindings.some(b => b.name === '_');
      return bindingsUseInput || readsInput(ir.body, newBound);
    }

    case 'if':
      return readsInput(ir.condition, shadowed) ||
             readsInput(ir.then, shadowed) ||
             readsInput(ir.else, shadowed);

    case 'lambda': {
      // Lambda params shadow outer variables
      const newBound = shadowed || ir.params.some(p => p.name === '_');
      return readsInput(ir.body, newBound);
    }

    case 'alternative':
      return ir.alternatives.some(alt => readsInput(alt, shadowed));

    case 'datapath':
      return false;  // DataPath is a pure value, doesn't reference variables

    case 'typedef': {
      // Type definitions add the type names to bound vars for the body
      const newBound = shadowed || ir.definitions.some(d => d.name === '_');
      return readsInput(ir.body, newBound);
    }

    case 'guard':
      // Check constraints and body for input usage
      return ir.constraints.some(c => readsInput(c.condition, shadowed)) ||
             readsInput(ir.body, shadowed);
  }
}
