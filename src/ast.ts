/**
 * AST node types for Elo expressions
 */

export type Expr = Literal | NullLiteral | StringLiteral | Variable | BinaryOp | UnaryOp | DateLiteral | DateTimeLiteral | DurationLiteral | TemporalKeyword | FunctionCall | MemberAccess | LetExpr | IfExpr | Lambda | ObjectLiteral | ArrayLiteral | Alternative | Apply | DataPath | TypeDef | GuardExpr;

/**
 * Where a node came from in the source, 1-based.
 *
 * Opt-in: `parse(source)` produces no locations and the factory functions
 * never add any, so an AST built by hand or compared with deepStrictEqual is
 * unaffected. `parse(source, { locations: true })` fills them in, which is
 * what every diagnostic needs to say *where* a problem is — the checker, the
 * transform and the emission alike, so `eloc` and `elo` always ask for them.
 */
export interface SourceLocation {
  line: number;
  column: number;
  /**
   * Which source the line and column are in, when that is not the program's
   * own. An import inlines a module, so a node of the resulting tree may come
   * from any file of the import graph, and a diagnostic that only said
   * `3:5` would point at the wrong text.
   */
  file?: string;
}

/**
 * Every AST node may carry a source location. Consumers must treat it as
 * absent unless they asked for it.
 */
export interface Located {
  loc?: SourceLocation;
}

/**
 * How a position is written in a refusal: the spelling parse errors have
 * always used, so one diagnostic reads like the next.
 */
export function formatSourceLocation(loc: SourceLocation): string {
  const where = `line ${loc.line}, column ${loc.column}`;
  return loc.file ? `${where} of ${loc.file}` : where;
}

/** An error that has already been told where it happened. */
interface LocatedError extends Error {
  loc?: SourceLocation;
}

/** True of a refusal that already says where it happened. */
export function isLocated(error: unknown): boolean {
  return error instanceof Error && (error as LocatedError).loc !== undefined;
}

/**
 * Say where a refusal happened, if that is not already known.
 *
 * The first frame to know wins, which is the innermost one: the compiler
 * recurses, so the node in hand at the throw is the smallest piece of source
 * the refusal is about, and every frame above it is a larger piece of the same
 * program. A refusal that named them all would name the whole file.
 *
 * Returns what it was given when there is no position to add, so a caller
 * reads as `throw locate(error, node.loc)` either way — including when
 * positions were not recorded at all, where every message is what it was.
 */
export function locate(error: unknown, loc: SourceLocation | undefined): unknown {
  if (!loc || !(error instanceof Error)) return error;
  const located = error as LocatedError;
  if (located.loc) return located;
  located.loc = loc;
  located.message = `${located.message} at ${formatSourceLocation(loc)}`;
  return located;
}

/**
 * Literal value (number or boolean)
 */
export interface Literal extends Located {
  type: 'literal';
  value: number | boolean;
  /**
   * True when the source wrote the number with a decimal point. `1.0` and `1`
   * are the same JavaScript number, so the distinction cannot be recovered
   * from `value` alone.
   */
  isFloat?: boolean;
}

/**
 * Null literal
 */
export interface NullLiteral extends Located {
  type: 'null';
}

/**
 * String literal (single-quoted)
 */
export interface StringLiteral extends Located {
  type: 'string';
  value: string;
}

/**
 * Date literal (ISO8601 date string)
 */
export interface DateLiteral extends Located {
  type: 'date';
  value: string; // YYYY-MM-DD
}

/**
 * DateTime literal (ISO8601 datetime string)
 */
export interface DateTimeLiteral extends Located {
  type: 'datetime';
  value: string; // ISO8601 format
}

/**
 * Duration literal (ISO8601 duration)
 */
export interface DurationLiteral extends Located {
  type: 'duration';
  value: string; // ISO8601 duration like P1D, PT1H30M
}

/**
 * Temporal keyword (NOW, TODAY, TOMORROW, YESTERDAY, and period boundaries)
 */
export interface TemporalKeyword extends Located {
  type: 'temporal_keyword';
  keyword: 'NOW' | 'TODAY' | 'TOMORROW' | 'YESTERDAY'
    | 'SOD' | 'EOD'   // Start/End of Day
    | 'SOW' | 'EOW'   // Start/End of Week
    | 'SOM' | 'EOM'   // Start/End of Month
    | 'SOQ' | 'EOQ'   // Start/End of Quarter
    | 'SOY' | 'EOY'   // Start/End of Year
    | 'BOT' | 'EOT';  // Beginning/End of Time
}

/**
 * Variable reference
 */
export interface Variable extends Located {
  type: 'variable';
  name: string;
}

/**
 * Binary operation
 */
export interface BinaryOp extends Located {
  type: 'binary';
  operator:
    // Arithmetic
    | '+' | '-' | '*' | '/' | '%' | '^'
    // Comparison
    | '<' | '>' | '<=' | '>=' | '==' | '!='
    // Logical
    | '&&' | '||';
  left: Expr;
  right: Expr;
}

/**
 * Unary operation
 */
export interface UnaryOp extends Located {
  type: 'unary';
  operator: '-' | '+' | '!';
  operand: Expr;
}

/**
 * Function call
 */
export interface FunctionCall extends Located {
  type: 'function_call';
  name: string;
  args: Expr[];
}

/**
 * Function application (calling an expression that evaluates to a function)
 */
export interface Apply extends Located {
  type: 'apply';
  fn: Expr;
  args: Expr[];
}

/**
 * Member access (dot notation)
 */
export interface MemberAccess extends Located {
  type: 'member_access';
  object: Expr;
  property: string;
}

/**
 * Variable binding in a let expression
 */
export interface LetBinding extends Located {
  name: string;
  value: Expr;
}

/**
 * Let expression: let x = 1, y = 2 in body
 */
export interface LetExpr extends Located {
  type: 'let';
  bindings: LetBinding[];
  body: Expr;
}

/**
 * If expression: if condition then consequent else alternative
 */
export interface IfExpr extends Located {
  type: 'if';
  condition: Expr;
  then: Expr;
  else: Expr;
}

/**
 * Lambda expression: fn( params ~> body )
 */
export interface Lambda extends Located {
  type: 'lambda';
  params: string[];
  body: Expr;
}

/**
 * Helper functions to create AST nodes
 */
export function literal(value: number | boolean, isFloat = false): Literal {
  return isFloat ? { type: 'literal', value, isFloat } : { type: 'literal', value };
}

export function nullLiteral(): NullLiteral {
  return { type: 'null' };
}

export function stringLiteral(value: string): StringLiteral {
  return { type: 'string', value };
}

export function dateLiteral(value: string): DateLiteral {
  return { type: 'date', value };
}

/**
 * A date in a program is a calendar date, so it says no timezone: `Z` and an
 * offset are refused. What carries one is a text, and `Datetime` converts it.
 * Asked by the parser and by the transform, which an AST reaches on its own.
 */
export function assertNoTimezone(value: string): void {
  // Two searches and not one pattern: `.*T\d.*?` reads a long text once per `T0`.
  const time = value.search(/T\d/);
  if (time < 0) return;
  const said = /(?:[Zz]|[+-][0-9:]*)$/.exec(value.slice(time));
  if (!said) return;
  throw new Error(`A date literal has no timezone: write D${value.slice(0, time + said.index)}, or Datetime('${value}') to convert it to the timezone of the program`);
}

export function dateTimeLiteral(value: string): DateTimeLiteral {
  return { type: 'datetime', value };
}

export function durationLiteral(value: string): DurationLiteral {
  return { type: 'duration', value };
}

export function variable(name: string): Variable {
  return { type: 'variable', name };
}

export function binary(operator: BinaryOp['operator'], left: Expr, right: Expr): BinaryOp {
  return { type: 'binary', operator, left, right };
}

export function unary(operator: UnaryOp['operator'], operand: Expr): UnaryOp {
  return { type: 'unary', operator, operand };
}

export function temporalKeyword(keyword: TemporalKeyword['keyword']): TemporalKeyword {
  return { type: 'temporal_keyword', keyword };
}

export function functionCall(name: string, args: Expr[]): FunctionCall {
  return { type: 'function_call', name, args };
}

export function apply(fn: Expr, args: Expr[]): Apply {
  return { type: 'apply', fn, args };
}

export function memberAccess(object: Expr, property: string): MemberAccess {
  return { type: 'member_access', object, property };
}

/**
 * Refuses a name bound twice in the same scope.
 *
 * `let` and its type form both keep their bindings flat, which puts them in
 * one scope in the target too — and the targets disagree on what a repeated
 * name means there: Ruby and Python rebind, while `const x` twice is not even
 * legal JavaScript. Nesting is the unambiguous way to shadow a name, and it
 * stays legal.
 */
export function assertDistinctNames(named: Array<{ name: string } & Located>, what: string): void {
  const seen = new Map<string, Located>();
  for (const item of named) {
    const first = seen.get(item.name);
    if (first) {
      // Reported at the second one, with the first mentioned: the author is
      // reading the line they just wrote, and the earlier name is the context
      // they need rather than the thing to fix.
      const error = locate(new Error(`Duplicate ${what} '${item.name}'`), item.loc) as Error;
      if (first.loc) {
        // The file is named once: two names colliding in one file is the usual
        // case, and saying it twice reads as though they were in two.
        const sameFile = first.loc.file === item.loc?.file;
        const where = formatSourceLocation(sameFile ? { ...first.loc, file: undefined } : first.loc);
        error.message += ` (first at ${where})`;
      }
      throw error;
    }
    seen.set(item.name, item);
  }
}

/**
 * Creates a let expression: let a = 1, b = 2 in body
 *
 * The bindings are kept flat, and each is in scope for the ones after it.
 */
export function letExpr(bindings: LetBinding[], body: Expr): LetExpr {
  if (bindings.length === 0) {
    throw new Error('Let expression must have at least one binding');
  }

  assertDistinctNames(bindings, 'binding');

  // Kept flat on purpose. Desugaring `let a = 1, b = 2, c = 3 in body` into
  // nested single-binding lets made every binding count as one level of
  // nesting, so a program was capped at 100 bindings by the transform depth
  // guard — a limit meant for deeply nested expressions, not for program
  // size. transformLet already threads the environment binding by binding, so
  // sequential scoping is unchanged.
  return { type: 'let', bindings, body };
}

/**
 * Creates an if expression: if condition then consequent else alternative
 */
export function ifExpr(condition: Expr, thenBranch: Expr, elseBranch: Expr): IfExpr {
  return { type: 'if', condition, then: thenBranch, else: elseBranch };
}

/**
 * Creates a lambda expression: fn( params ~> body )
 */
export function lambda(params: string[], body: Expr): Lambda {
  // The parameters share the lambda's scope, and no target accepts a name
  // twice in a parameter list — `(a, a) => a`, `->(a, a) { a }` and
  // `lambda a, a: a` are all syntax errors.
  assertDistinctNames(params.map((name) => ({ name })), 'parameter');

  return { type: 'lambda', params, body };
}

/**
 * Object property (key-value pair)
 */
export interface ObjectProperty {
  key: string;
  value: Expr;
}

/**
 * Object literal: {key: value, ...}
 */
export interface ObjectLiteral extends Located {
  type: 'object';
  properties: ObjectProperty[];
}

/**
 * Creates an object literal: {key: value, ...}
 */
export function objectLiteral(properties: ObjectProperty[]): ObjectLiteral {
  return { type: 'object', properties };
}

/**
 * Array literal: [expr, expr, ...]
 */
export interface ArrayLiteral extends Located {
  type: 'array';
  elements: Expr[];
}

/**
 * Creates an array literal: [expr, expr, ...]
 */
export function arrayLiteral(elements: Expr[]): ArrayLiteral {
  return { type: 'array', elements };
}

/**
 * Alternative expression: a | b | c
 * Evaluates alternatives left-to-right, returns first non-null value.
 */
export interface Alternative extends Located {
  type: 'alternative';
  alternatives: Expr[];
}

/**
 * Creates an alternative expression: a | b | c
 */
export function alternative(alternatives: Expr[]): Alternative {
  if (alternatives.length < 2) {
    throw new Error('Alternative expression must have at least two alternatives');
  }
  return { type: 'alternative', alternatives };
}

/**
 * DataPath literal: .x.y.z or .items.0.name
 * A path for navigating data structures, inspired by JSONPath.
 * Segments can be property names (strings) or array indices (numbers).
 */
export interface DataPath extends Located {
  type: 'datapath';
  segments: (string | number)[];
}

/**
 * Creates a datapath literal: .x.y.z
 */
export function dataPath(segments: (string | number)[]): DataPath {
  if (segments.length === 0) {
    throw new Error('DataPath must have at least one segment');
  }
  return { type: 'datapath', segments };
}

/**
 * Type expression for type definitions
 * Used in `let Person = { name: String, age: Int }` style declarations
 */
export type TypeExpr = TypeRef | TypeSchema | SubtypeConstraint | ArrayType | UnionType;

/**
 * Reference to a base type: String, Int, Bool, Date, Datetime, Any
 */
export interface TypeRef {
  kind: 'type_ref';
  name: string;  // 'String', 'Int', 'Bool', 'Date', 'Datetime', 'Any'
}

/**
 * Object type schema: { name: String, age: Int }
 * extras controls handling of extra attributes:
 * - undefined/'closed': extra attributes are not allowed (default)
 * - 'ignored': extra attributes are allowed but not included in output
 * - TypeExpr: extra attributes are allowed and must match this type
 */
export interface TypeSchema {
  kind: 'type_schema';
  properties: TypeSchemaProperty[];
  extras?: 'closed' | 'ignored' | TypeExpr;
}

/**
 * A single constraint with optional label
 */
export interface Constraint {
  label?: string;         // Optional label: 'positive' or 'must be positive'
  condition: Expr;        // The constraint expression: i > 0
}

/**
 * Subtype constraint: Int(i | i > 0) or Int(i | positive: i > 0, even: i % 2 == 0)
 * A base type with one or more predicate constraints
 */
export interface SubtypeConstraint {
  kind: 'subtype_constraint';
  baseType: TypeExpr;     // The base type (can be any type expr)
  variable: string;       // 'i' in Int(i | i > 0)
  constraints: Constraint[];  // One or more labeled constraints
}

/**
 * Array type: [Int], [String], [{ name: String }]
 */
export interface ArrayType {
  kind: 'array_type';
  elementType: TypeExpr;
}

/**
 * Union type: Int|String, String|Int|Bool
 * Tries each type in order, returns first successful parse
 */
export interface UnionType {
  kind: 'union_type';
  types: TypeExpr[];
}

/**
 * Property in a type schema
 */
export interface TypeSchemaProperty {
  key: string;
  typeExpr: TypeExpr;
  optional?: boolean;  // true for `name :? Type` syntax
}

/**
 * A type name bound to a type expression, outside of any expression.
 *
 * This is what a file's type prelude declares. It becomes a `TypeDef` node
 * once there is a body to use it in — see `withTypeDefs`.
 */
export interface TypeBinding extends Located {
  name: string;
  typeExpr: TypeExpr;
}

/**
 * One import of a program's header.
 *
 * Either a list of names — `import { Person, double } from './m'` — or an
 * alias for the module's value — `import './m' as r`. Never both: the two
 * forms reach different halves of a module, and an import that did both would
 * have to say which name belongs to which half.
 *
 * Like `TypeBinding`, this is not an `Expr`. An import is resolved before the
 * tree exists — see `src/modules.ts`, which turns it into the type definitions
 * and let bindings it stands for.
 */
export interface ImportDecl extends Located {
  /** The module path, as written. */
  path: string;
  /**
   * The names to import, uppercase ones naming types and lowercase ones
   * values. Empty for the alias form.
   */
  names: string[];
  /** The name the module's value is bound to, for the alias form. */
  alias?: string;
}

/**
 * Type definitions: let Person = { name: String, age: Int }, People = [Person] in body
 * Binds type names (uppercase) to type expressions.
 * The body can use a type via pipe: data |> Person
 */
export interface TypeDef extends Located {
  type: 'typedef';
  definitions: TypeBinding[];  // One or more, each in scope for the next
  body: Expr;                  // The expression where these types are used
}

/**
 * Creates a type reference: String, Int, etc.
 */
export function typeRef(name: string): TypeRef {
  return { kind: 'type_ref', name };
}

/**
 * Creates a type schema: { name: String, age: Int }
 */
export function typeSchema(properties: TypeSchemaProperty[], extras?: 'closed' | 'ignored' | TypeExpr): TypeSchema {
  return { kind: 'type_schema', properties, extras };
}

/**
 * Creates a type definition expression
 *
 * Kept flat, as `letExpr` is: nesting one node per definition made every
 * definition count as one level of nesting, so a file was capped at a hundred
 * type definitions by the transform depth guard — a limit meant for deeply
 * nested expressions, not for how many types a file declares. Each definition
 * is still in scope for the ones after it, and for the body.
 *
 * `typeDef(name, typeExpr, body)` — the single-definition form, and the only
 * one there was up to 1.1.1 — is still accepted. The factory is reachable from
 * the package entry, so that call shape is a published interface whatever it
 * was meant to be, and a host that builds a one-type definition should not
 * have to be rewritten for a change it gains nothing from.
 */
export function typeDef(definitions: TypeBinding[], body: Expr): TypeDef;
export function typeDef(name: string, typeExpr: TypeExpr, body: Expr): TypeDef;
export function typeDef(
  first: TypeBinding[] | string,
  second: Expr | TypeExpr,
  third?: Expr
): TypeDef {
  const definitions = typeof first === 'string'
    ? [{ name: first, typeExpr: second as TypeExpr }]
    : first;
  const body = (typeof first === 'string' ? third : second) as Expr;

  if (definitions.length === 0) {
    throw new Error('Type definition must have at least one definition');
  }

  // The definitions share one scope now that they are flat, so a name defined
  // twice is refused rather than silently resolved to one of the two — the
  // targets do not even agree on which one that would be.
  assertDistinctNames(definitions, 'type definition');

  return { type: 'typedef', definitions, body };
}

/**
 * Scopes `body` under `bindings`, each in scope for the next.
 *
 * `[A, B]` around `body` gives `let A = …, B = … in body`, so B may refer to
 * A. A type prelude is sugar for that let, and this is where the sugar is
 * undone.
 */
export function withTypeDefs(bindings: TypeBinding[], body: Expr): Expr {
  return bindings.length === 0 ? body : typeDef(bindings, body);
}

/**
 * Scopes `body` under `bindings`, as `let … in body` does.
 *
 * The value half of `withTypeDefs`, and for the same reason: an import gives a
 * list of bindings that may be empty, and an empty `let` is not a thing.
 */
export function withLetBindings(bindings: LetBinding[], body: Expr): Expr {
  return bindings.length === 0 ? body : letExpr(bindings, body);
}

/**
 * Creates a subtype constraint: Int(i | i > 0) or Int(i | positive: i > 0, even: i % 2 == 0)
 */
export function subtypeConstraint(baseType: TypeExpr, variable: string, constraints: Constraint[]): SubtypeConstraint {
  return { kind: 'subtype_constraint', baseType, variable, constraints };
}

/**
 * Creates an array type: [Int]
 */
export function arrayType(elementType: TypeExpr): ArrayType {
  return { kind: 'array_type', elementType };
}

/**
 * Creates a union type: Int|String
 */
export function unionType(types: TypeExpr[]): UnionType {
  if (types.length < 2) {
    throw new Error('Union type must have at least two types');
  }
  return { kind: 'union_type', types };
}

/**
 * Guard expression: guard [label:] condition in body
 * Used for preconditions (guard) and postconditions (check).
 * Throws at runtime if condition is false, unless guards are stripped.
 */
export interface GuardExpr extends Located {
  type: 'guard';
  constraints: Constraint[];  // One or more labeled constraints
  body: Expr;
  guardType: 'guard' | 'check';  // Semantic distinction for clarity
}

/**
 * Creates a guard expression
 * Multiple guards get nested: guard a in guard b in body
 */
export function guardExpr(constraints: Constraint[], body: Expr, guardType: 'guard' | 'check' = 'guard'): GuardExpr {
  if (constraints.length === 0) {
    throw new Error('Guard expression must have at least one constraint');
  }
  return { type: 'guard', constraints, body, guardType };
}
