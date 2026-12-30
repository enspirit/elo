/**
 * Static type checking for Elo
 *
 * An optional, self-contained checker. It walks the AST, infers a type for
 * every node, and reports what it cannot justify. Nothing in the compile path
 * calls it: `parse`, `transform` and the four compilers behave exactly the same
 * whether or not it runs.
 *
 * The dependency can be made to run the other way, and only that way: a caller
 * that wants it (`readInput`) takes the per-node types from
 * `typecheckWithAnnotations` and hands them to `transform`, which consults them
 * where its own inference says `any`. The checker still knows nothing about the
 * compilers, and a compiler with no map behaves as it always did.
 *
 * Four properties shape the design:
 *
 *  - **It reads the AST only.** The one thing it shares with the compiler is
 *    `typedefs.ts`, the table that says which signatures exist and what they
 *    return. Type *knowledge* is therefore never duplicated, only the walk.
 *
 *  - **It collects, it never throws.** On a node it cannot justify it records
 *    a diagnostic, gives the node type `any`, and carries on — so one pass
 *    reports every problem in an expression. `transform` throws on the first
 *    hard error and structurally cannot do this.
 *
 *  - **`any` suppresses errors.** The input `_` is `any` until it is coerced,
 *    and so are lambda parameters whose element type is unknown. Reporting
 *    those would fire on nearly every program, so a call with an unknown
 *    argument type is accepted in silence.
 *
 *  - **It is more precise than the compiler, and the difference is what it
 *    knows rather than what it can say.** There is one type — `EloType`, which
 *    carries schemas, element types and unions — so the checker no longer
 *    carries a lattice of its own and no longer has to project down to a
 *    poorer one. It is more precise because it follows a declaration through
 *    `let X = { … } in _ |> X` and the transform does not, not because it has
 *    somewhere richer to write the answer down. That also means handing the
 *    answer over loses nothing: `typecheckWithAnnotations` gives the transform
 *    the type it actually inferred.
 *
 * Why no inference algorithm: Elo has no type variables, no recursion
 * (`transform.ts` rejects it) and no parametric polymorphism, and its only
 * subtyping relation is `t ≤ any`. A bottom-up pass consulting an overloaded
 * signature table is all that is needed — unification would be the wrong tool,
 * not a more powerful one. Strict typing reads the body of a function once per
 * type of argument it is called with, which ends for the same reason: nothing
 * calls itself. `work.ts` bounds how often.
 */
import { assertNesting } from './nesting';
import {
  Known,
  calledOperands,
  isSortPath,
  GIVEN,
  isKnownFunction,
  isStandardFunction,
  knownFunction,
  knownOf,
  knownParam,
  closeParams,
  noteNeeds,
  refusalToGive,
  refusalToHand,
  Param,
  refusalToCall,
  unknownFunction,
} from './known';
import { ownEntry } from './lookup';
import { Work, spend } from './work';
import { Limits, limitsOf, raise } from './limits';

import { assertAst } from './ast-validator';
import { Bindings, NameScope, Names, Scope } from './scope';
import { Constraint, Expr, Lambda, locate, SourceLocation, TypeExpr } from './ast';
import {
  BUILTIN_TYPES,
  EloType,
  Extras,
  SchemaProp,
  TypeAnnotations,
  TypeKind,
  Types,
  arrayOf,
  branchType,
  declaresProperty,
  describeType,
  fnOf,
  isNullable,
  isUnknown,
  join,
  nullable,
  objectOf,
  propertyType,
  stripNull,
  structurallyEquals,
  typeId,
  typesWithin,
  releaseTypeTable,
  unionsOf,
} from './types';
import { eloTypeDefs } from './typedefs';
import { formatSignature } from './stdlib';
import { parseExtractTemplate } from './extract';

/**
 * What kind of problem a diagnostic reports.
 */
export type DiagnosticCode =
  /** A name no signature in the type table knows. */
  | 'unknown-function'
  /** A known name, but no signature accepts this many arguments. */
  | 'wrong-arity'
  /** A known name and arity, but no signature accepts these types. */
  | 'no-matching-signature'
  /** The same, for a node the author wrote as an operator. */
  | 'operator-type-mismatch'
  /** A condition (`if`, `guard`, `check`) whose type is known and is not Bool. */
  | 'non-bool-condition'
  /** A field a declared schema says cannot be there. */
  | 'unknown-field'
  /** Reading a field off something that has none, like an Int or a Date. */
  | 'invalid-member-access'
  /** An unknown name in a type expression. */
  | 'unknown-type'
  /** Strict mode only: the program relies on a value of unknown type. */
  | 'unresolved-any'
  /** A value that may be null used where null is not accepted. */
  | 'nullable-misuse'
  /** A construct the transform rejects outright, whatever the types say. */
  | 'not-allowed'
  /** The checker gave up to protect itself; see `maxDepth`. */
  | 'nesting-too-deep';

/**
 * A single problem found in an expression.
 *
 * `loc` is present only when the AST was parsed with `{ locations: true }`.
 */
export interface Diagnostic {
  severity: 'error' | 'warning';
  code: DiagnosticCode;
  message: string;
  loc?: SourceLocation;
}

/**
 * Render a diagnostic for a human: `3:11: error: … [code]`, with the position
 * dropped when the AST carried none, and prefixed with the file when the node
 * came from an imported module rather than from the program itself.
 */
export function formatDiagnostic(diagnostic: Diagnostic): string {
  const { loc } = diagnostic;
  const file = loc?.file ? `${loc.file}:` : '';
  const where = loc ? `${file}${loc.line}:${loc.column}: ` : '';
  return `${where}${diagnostic.severity}: ${diagnostic.message} [${diagnostic.code}]`;
}

/**
 * Options for `typecheck`.
 */
export interface TypecheckOptions {
  /**
   * Treat undefined variables as `any` instead of reporting them.
   *
   * Mirrors `TransformOptions.allowUndefinedVariables`, which the SQL target
   * uses because a bare name there is a column reference.
   */
  allowUndefinedVariables?: boolean;
  /**
   * Maximum expression nesting the checker will walk. Matches the transform's
   * guard: the checker runs at compile time, so it carries the same obligation
   * to terminate on hostile input rather than overflow the host stack.
   * The same as `limits.maxDepth`, which it wins over.
   */
  maxDepth?: number;
  /** The limits of this compile, where they differ from the defaults: see `Limits`. */
  limits?: Partial<Limits>;
  /**
   * Declare the type of the input `_`.
   *
   * `_ |> Order` already says this in the language, and that stays the form to
   * teach. This is for a host that already knows the shape of its data — a
   * formula editor that knows its columns — and would rather supply it than
   * make the author restate it. Takes a parsed type expression, so there is
   * one spelling of a schema: `parseTypeExpr('{ total: Int }')`.
   */
  inputType?: TypeExpr;
  /**
   * Require every call to be fully typed.
   *
   * Without this, an argument of unknown type is accepted in silence, which is
   * what keeps the checker quiet about an uncoerced `_`. With it, relying on
   * something unknown is itself reported — which in practice means *the
   * program must declare its input*. That is the idiomatic form, so strict
   * mode is how a host requires idiomatic Elo and can then promise that a
   * saved formula will not fail at evaluation for type reasons.
   */
  strict?: boolean;
}

/**
 * How many member combinations the checker will try when resolving a call on
 * union-typed arguments. A union is small in practice; the cap is there so a
 * pathological type expression cannot make the checker do exponential work.
 */
const MAX_UNION_COMBINATIONS = 32;

/** Most declared fields an `unknown-field` message lists. */
const MAX_LISTED_FIELDS = 20;

/** Variable name to type. */
type TypeEnv = Bindings<EloType>;

/** Type name to the structure it stands for. */
type TypeNameEnv = Bindings<EloType>;

/**
 * Access paths a null check has established something about, keyed by their
 * source text (`order.customer.name`).
 *
 * This is the checker's only flow sensitivity, and it is deliberately narrow:
 * `isNull`/`isNotNull` applied to a syntactic path, under `!`, `&&` and `||`,
 * plus the `|` operator. No general path sensitivity — that is where this kind
 * of thing stops being simple, and `|` covers the rest.
 */
type Narrowing = Names;

/** A name bound again is another value: what was established of the outer one does not hold for it. */
class Hiding implements Names {
  private readonly names = new Set<string>();
  constructor(private readonly outer: Names) {}

  hide(name: string): void {
    this.names.add(name);
  }

  has(path: string): boolean {
    const dot = path.indexOf('.');
    return !this.names.has(dot < 0 ? path : path.slice(0, dot)) && this.outer.has(path);
  }
}

/**
 * A function of the program, with what surrounded it where it was written: a
 * call reads its body there, with the types of the arguments it is given.
 */
interface Closure {
  lambda: Lambda;
  env: TypeEnv;
  types: TypeNameEnv;
  knownNames: Scope<Known | undefined>;
  narrowed: Narrowing;
  /** What it answers, by the types it was given. */
  answers: Map<string, EloType>;
}

/** What `fail` answers: nothing, so a choice it is part of has the type of the others. */
const NEVER: EloType = { kind: 'any' };

/**
 * How much deeper than one expression strict typing may go. It reads a
 * function where it is called, so functions that call each other nest without
 * the program nesting; the nesting of the program itself is bounded apart.
 */
const CALL_DEPTH = 3;

/** The kinds two values are ordered by: a value is only ordered with one of its group. */
const ORDER_GROUPS: Partial<Record<TypeKind, string>> = {
  int: 'number', float: 'number', string: 'string',
  date: 'date', datetime: 'date', duration: 'duration',
};

/** Whether any two values of these types can be ordered. */
function orderable(types: readonly EloType[]): boolean {
  const members = types.flatMap((type) => type.members ?? [type]);
  spend(members.length);
  const group = ORDER_GROUPS[members[0].kind];
  return group !== undefined && members.every((member) => ORDER_GROUPS[member.kind] === group);
}

/** How often `reduce` is tried on the answer of its function before its type is given up. */
const MAX_ACCUMULATOR_TURNS = 4;

/** What makes two diagnostics the same one, said twice. */
function saying({ code, message, loc }: Pick<Diagnostic, 'code' | 'message' | 'loc'>): string {
  return JSON.stringify([code, message, loc?.file, loc?.line, loc?.column]);
}

/** Whether every value of a type is a number. */
function isNumber(type: EloType): boolean {
  return isAlways(type, ['int', 'float']);
}

/** Whether every value of a type is of one of these kinds. */
function isAlways(type: EloType, kinds: readonly TypeKind[]): boolean {
  return (type.members ?? [type]).every((member) => kinds.includes(member.kind));
}

/**
 * Check an expression and return everything that could not be justified.
 * An empty array means the checker found nothing to object to — which is not
 * the same as "fully typed", since `any` is accepted in silence.
 */
export function typecheck(expr: Expr, options: TypecheckOptions = {}): Diagnostic[] {
  return new Checker(options).run(expr).diagnostics;
}

/**
 * The two codes that say: these argument types are known, and no signature in
 * the table accepts them. One defect, under two names — `operator-type-mismatch`
 * is the same thing for a node the author wrote as an operator.
 */
const MISSING_SIGNATURE: ReadonlySet<DiagnosticCode> = new Set([
  'no-matching-signature',
  'operator-type-mismatch',
]);

/** Most diagnostics of one code a check keeps. */
const MAX_REPORTED_PER_CODE = 1000;

/**
 * The fields a type declares, as a diagnostic lists them. Made once per type:
 * every read of a field it does not have named them again, which was uses
 * times the length of the names.
 */
const DECLARED_FIELDS = new WeakMap<EloType, string>();
function declaredFields(object: EloType): string {
  let listed = DECLARED_FIELDS.get(object);
  if (listed === undefined) {
    const props = object.props ?? [];
    const names = props.slice(0, MAX_LISTED_FIELDS).map((p) => p.key);
    if (props.length > names.length) names.push('…');
    listed = names.length > 0 ? ` Declared: ${names.join(', ')}.` : '';
    DECLARED_FIELDS.set(object, listed);
  }
  return listed;
}

/**
 * Refuse a call whose argument types are known and match no declared signature.
 *
 * This runs on every compile, not on request, which is why it is here rather
 * than in `eloc`. Whether such a call was refused used to depend on the
 * target's bindings: Ruby registers the period-boundary family on `any`, and
 * `StdLib.lookup` generalizes a concrete type to `any`, so
 * `startOfMonth('2026-03-15')` compiled on Ruby and was refused on the other
 * three — while `round('x')` and `'a' - 1` compiled on all four. The signature
 * table is the language's, so the refusal is too.
 *
 * `StdLib`'s own "No signature" error stays as a backstop, for a target that
 * is missing an implementation the table declares. That is a compiler bug
 * rather than an author's mistake, and it can no longer be the only thing
 * standing between an ill-typed program and emitted code.
 *
 * Only these two codes. An argument the checker cannot type is a different
 * matter and stays compilable — that is `unresolved-any`, which strict typing
 * asks for — and so are the checker's other objections, which a declared input type
 * still reports.
 *
 * The cost is a second walk of the tree on every compile, which takes a
 * compile from roughly 0.01ms to 0.13ms. It buys the cases the transform
 * cannot see on its own: `let Row = { d: String } in startOfMonth((_ |> Row).d)`
 * is the one a real program hits, and only the checker reads the declaration
 * well enough to know `.d` is a String there.
 */
export function refuseMissingSignature(expr: Expr, options: TypecheckOptions = {}): void {
  const found = typecheck(expr, options).find((d) => MISSING_SIGNATURE.has(d.code));
  if (found) throw locate(new Error(found.message), found.loc);
}

/**
 * Check an expression and return its type alongside the diagnostics.
 */
export function typecheckWithType(
  expr: Expr,
  options: TypecheckOptions = {}
): { type: EloType; diagnostics: Diagnostic[] } {
  const { type, diagnostics } = new Checker(options).run(expr);
  return { type, diagnostics };
}

/**
 * Check an expression and return the per-node types alongside the diagnostics,
 * for a caller that wants to compile with them (`readInput`).
 *
 * A program the checker objected to gets **no** annotations, and the refusal is
 * here rather than at each call site so it cannot be skipped by accident. On a
 * reported node the recorded type is `any`-by-recovery: it carries the
 * checker's attempt at a guess, not its conclusion, and emitting from it would
 * turn a visible diagnostic into silently wrong code. A caller that wants to
 * compile anyway can simply not pass the map.
 */
export function typecheckWithAnnotations(
  expr: Expr,
  options: TypecheckOptions = {}
): { types: TypeAnnotations; diagnostics: Diagnostic[] } {
  const { types, diagnostics } = new Checker(options).run(expr);
  return { types: diagnostics.length > 0 ? new Map() : types, diagnostics };
}

/**
 * The same as `typecheckWithType`, which it now is: there is one type, so
 * there is no poorer version of the answer to return instead.
 *
 * @deprecated call `typecheckWithType`
 */
export function typecheckStructural(
  expr: Expr,
  options: TypecheckOptions = {}
): { type: EloType; diagnostics: Diagnostic[] } {
  return typecheckWithType(expr, options);
}

class Checker {
  private readonly diagnostics: Diagnostic[] = [];
  /**
   * The type found for every node, keyed on node identity, or `null` where two
   * visits disagreed. Keyed on the object because the checker and `transform`
   * walk the same AST.
   */
  private annotations = new Map<Expr, EloType | null>();
  private readonly allowUndefinedVariables: boolean;
  private readonly maxDepth: number;
  private readonly strict: boolean;
  private readonly inputType?: TypeExpr;
  /** Paths a surrounding null check has established are not null. */
  private narrowed: Narrowing = new Set();
  /**
   * What each expression is known to be, as the transform has it (`known.ts`):
   * a call on a function the program did not write is refused there, and
   * reported here.
   */
  private known = new WeakMap<Expr, Known>();
  private knownNames = new Scope<Known | undefined>();
  /** Strict typing: the functions and the paths of the program, by the `origin` of their type. */
  private readonly closures = new Map<number, Closure>();
  private readonly paths = new Map<number, readonly (string | number)[]>();
  private origins = 0;
  private readonly said = new Set<string>();
  private reported = new Map<DiagnosticCode, number>();
  private readonly work: Work;
  private readonly limits: Limits;
  private readonly unionFields = new WeakMap<EloType, Map<string, EloType>>();
  private reportsMade = 0;

  constructor(options: TypecheckOptions) {
    this.allowUndefinedVariables = options.allowUndefinedVariables ?? false;
    this.limits = limitsOf(options.limits);
    unionsOf(this.limits);
    this.maxDepth = options.maxDepth ?? this.limits.maxDepth;
    this.work = new Work('the type checker', this.limits.maxWorkPerNode);
    this.strict = options.strict ?? false;
    this.inputType = options.inputType;
  }

  run(expr: Expr): { type: EloType; diagnostics: Diagnostic[]; types: TypeAnnotations } {
    // Every typecheck entry point reaches this: the AST is validated before it
    // is read (see src/ast-validator).
    assertAst(expr, { maxValues: this.limits.maxAstValues });
    assertNesting(expr, this.limits);
    releaseTypeTable();
    const env = new Scope<EloType>();
    if (this.inputType) {
      // Given by the host, and not through the parser: checked to be a type,
      // and counted, as the expression is. A type built by hand may share its
      // parts, and is read as the tree it stands for.
      assertAst(this.inputType, { root: 'typeExpr', maxValues: this.limits.maxAstValues });
      assertNesting(this.inputType, this.limits);
      env.set('_', this.typeExprToCheckType(this.inputType, env, new Map(), 0));
    }
    const type = this.check(expr, env, new Map(), 0);
    if (this.strict) {
      this.checkHandedOut(type);
      const recorded = this.annotations;
      this.checkUncalled();
      this.annotations = recorded;
    }
    return { type, diagnostics: this.diagnostics, types: this.exportAnnotations() };
  }

  /**
   * The annotations worth handing to the emitter: the nodes one visit agreed
   * on, minus the ones it could say nothing useful about. `any` is dropped
   * because it is what the transform already assumes, so keeping it would only
   * make the map bigger.
   */
  private exportAnnotations(): TypeAnnotations {
    const exported = new Map<Expr, EloType>();
    for (const [expr, type] of this.annotations) {
      if (type && type.kind !== 'any') exported.set(expr, type);
    }
    return exported;
  }

  /**
   * Infer the type of an expression, recording what was found for `transform`
   * to consult, and reporting what cannot be justified.
   *
   * A node can be visited more than once with different answers — a lambda
   * body is checked once per argument type combination of a union — and the
   * recording has no way to say which visit the emitter will be looking at. So
   * a second, disagreeing answer poisons the entry rather than overwriting it:
   * emitting from the wrong one of two types is the failure mode this feature
   * has to not have.
   */
  private check(expr: Expr, env: TypeEnv, types: TypeNameEnv, depth: number): EloType {
    this.work.visit(expr);
    const type = this.checkNode(expr, env, types, depth);
    this.noteKnown(expr);
    if (!this.annotations.has(expr)) {
      this.annotations.set(expr, type);
    } else {
      const seen = this.annotations.get(expr);
      // Compared all the way down: kind-equality would call two different
      // schemas the same and leave the entry unpoisoned.
      if (seen && !structurallyEquals(seen, type)) this.annotations.set(expr, null);
    }
    return type;
  }

  private noteKnown(expr: Expr): void {
    const known = knownOf(expr, (operand) => this.known.get(operand), (name) => {
      return this.knownNames.get(name);
    });
    if (known !== undefined) this.known.set(expr, known);
    else this.known.delete(expr);
  }

  /** Reports a callee that is not a function of the program, or is given a number of operands it does not take. */
  private reportUnknownFunction(
    known: Known | undefined,
    what: string,
    given: number,
    loc: SourceLocation | undefined
  ): boolean {
    const refusal = refusalToCall(known, what, given);
    if (refusal !== null) this.report('not-allowed', refusal, loc);
    return refusal === null;
  }

  private reportGiven(callee: Known | undefined, args: Expr[], loc: SourceLocation | undefined): boolean {
    const refusal = refusalToGive(callee, args.map((arg) => this.known.get(arg)));
    if (refusal !== null) this.report('not-allowed', refusal, loc);
    return refusal === null;
  }

  /**
   * Run a check in a scope of names: `bind` gives each what is known of it,
   * and hides what a null check established of the name it shadows.
   */
  private withNames<T>(run: (bind: (name: string, known: Known | undefined) => void) => T): T {
    const { knownNames, narrowed } = this;
    const names = (this.knownNames = new Scope<Known | undefined>(knownNames));
    const hiding = (this.narrowed = new Hiding(narrowed));
    try {
      return run((name, known) => {
        names.set(name, known);
        hiding.hide(name);
      });
    } finally {
      this.knownNames = knownNames;
      this.narrowed = narrowed;
    }
  }

  /**
   * Always returns a type: on failure that type is `any`, which stops one
   * mistake from cascading into a diagnostic at every enclosing node.
   */
  private checkNode(expr: Expr, env: TypeEnv, types: TypeNameEnv, depth: number): EloType {
    if (depth > (this.strict ? CALL_DEPTH : 1) * this.maxDepth) {
      this.report('nesting-too-deep', `Maximum expression depth exceeded (${this.maxDepth}): ${raise('maxDepth')}`, expr.loc);
      return Types.any;
    }
    const next = depth + 1;

    switch (expr.type) {
      case 'literal':
        if (typeof expr.value === 'boolean') return Types.bool;
        // `1.0` and `1` are the same JavaScript number; only the parser's
        // marker distinguishes them.
        return Number.isInteger(expr.value) && !expr.isFloat ? Types.int : Types.float;

      case 'string':
        return Types.string;

      case 'null':
        return Types.null;

      case 'date':
        return Types.date;

      case 'datetime':
        return Types.datetime;

      case 'duration':
        return Types.duration;

      case 'variable': {
        // An undefined variable is the transform's error to raise (it refuses
        // them to keep host globals out of reach); the checker only types it.
        const type = env.get(expr.name) ?? Types.any;
        return this.narrowed.has(expr.name) ? stripNull(type) : type;
      }

      case 'binary': {
        const left = this.check(expr.left, env, types, next);
        const logical = expr.operator === '&&' || expr.operator === '||';
        // The right side is only read when the left one did not settle the answer.
        const right = logical
          ? this.withNarrowing(nonNullPaths(expr.left, expr.operator === '&&'), () =>
              this.check(expr.right, env, types, next))
          : this.check(expr.right, env, types, next);
        const fn = BINARY_OPS[expr.operator];
        if (!fn) return Types.any;
        // The transform rejects `*` on a list outright, whatever the other
        // operand is (repeating a list is an unbounded allocation). Mirror it,
        // or the checker would pass a program no compiler accepts.
        if (fn === 'mul' && [left, right].some((t) => t.kind === 'array')) {
          this.report(
            'not-allowed',
            `Array multiplication is not supported: '*' requires numeric ` +
            `operands (or String * Number).`,
            expr.loc
          );
          return Types.any;
        }
        if (this.strict && logical) {
          for (const operand of [left, right]) {
            if (!isUnknown(operand) && operand.kind !== 'bool') {
              this.report('non-bool-condition', `'${expr.operator}' needs Bool operands, got ${describeType(operand)}`, expr.loc);
            }
          }
        }
        if (this.strict && ORDERINGS.has(fn)) {
          this.checkOrder(expr.operator, left, right, expr.loc);
          return Types.bool;
        }
        return this.resolve(fn, [left, right], 'operator-type-mismatch', expr.loc, expr.operator);
      }

      case 'unary': {
        const operand = this.check(expr.operand, env, types, next);
        const fn = UNARY_OPS[expr.operator];
        if (!fn) return Types.any;
        return this.resolve(fn, [operand], 'operator-type-mismatch', expr.loc, expr.operator);
      }

      case 'temporal_keyword':
        return TEMPORAL_KEYWORD_TYPES[expr.keyword] ?? Types.any;

      case 'function_call':
        return this.checkCall(expr.name, expr.args, expr.loc, env, types, next);

      case 'apply': {
        const callee = this.check(expr.fn, env, types, next);
        const given = expr.args.map((arg) => this.check(arg, env, types, next));
        const callable = this.reportUnknownFunction(
          this.known.get(expr.fn),
          expr.fn.type === 'variable' ? `'${expr.fn.name}'` : 'This value',
          expr.args.length,
          expr.loc
        ) && this.reportGiven(this.known.get(expr.fn), expr.args, expr.loc);
        return this.strict && callable ? this.callFunction(callee, given, next, expr.loc) : Types.any;
      }

      case 'member_access': {
        const object = this.check(expr.object, env, types, next);
        const type = this.fieldOf(object, expr.property, expr.loc);
        const path = pathOf(expr);
        return path && this.narrowed.has(path) ? stripNull(type) : type;
      }

      case 'let': {
        // Bindings see the ones before them, so the environment grows as we go.
        return this.withNames((bind) => {
          let scope = new Scope(env);
          for (const binding of expr.bindings) {
            const type = this.check(binding.value, scope, types, next);
            // A function keeps the scope it was written in, which a later
            // binding of the same name must not change.
            if (scope.has(binding.name)) scope = new Scope(scope);
            scope.set(binding.name, type);
            bind(binding.name, this.known.get(binding.value));
          }
          return this.check(expr.body, scope, types, next);
        });
      }

      case 'if': {
        this.checkCondition(expr.condition, env, types, next, 'if', expr.loc);
        // `if isNotNull(k.a) then k.a + 1 else …` knows k.a is not null in the
        // `then` branch; `if isNull(k.a) then … else k.a + 1` knows it in the
        // `else` branch.
        const thenType = this.withNarrowing(nonNullPaths(expr.condition, true), () =>
          this.check(expr.then, env, types, next)
        );
        const elseType = this.withNarrowing(nonNullPaths(expr.condition, false), () =>
          this.check(expr.else, env, types, next)
        );
        // Either branch may be the value. The transform has the same rule, so
        // the two never disagree: the `then` branch's type alone let an
        // operation on the `else` branch's value be emitted unchecked.
        return this.strict ? choice([thenType, elseType]) : branchType([thenType, elseType]);
      }

      case 'lambda':
        // A lambda reached outside a call site has no argument to type its
        // parameters from.
        return this.strict ? this.written(expr, env, types) : this.checkLambda(expr, [], env, types, next);

      case 'object': {
        // An object literal gives precise types for the keys it writes, so
        // `{ a: 1 }.a` is an Int. But it is left *open*: reading a key it does
        // not have yields null, which Elo treats as how you express absence
        // (`isNull({}.budget)`), not as a mistake. Only a declared schema —
        // where the runtime validates and coerces, and extras provably cannot
        // survive — makes an undeclared field reportable.
        const props: SchemaProp[] = expr.properties.map((prop) => ({
          key: prop.key,
          type: this.check(prop.value, env, types, next),
          optional: false,
        }));
        return objectOf(props, Types.any);
      }

      case 'array': {
        const elements = expr.elements.map((element) => this.check(element, env, types, next));
        return arrayOf(join(elements));
      }

      case 'alternative': {
        // `a | b` yields the first non-null value, so whatever it returns is
        // not null: `k.a | 0` is an Int even when `a` is optional. This is the
        // compact way to handle an optional field.
        const alternatives = expr.alternatives
          .map((alt) => this.check(alt, env, types, next))
          // The last one is the answer whatever it is, null included.
          .map((type, i) => (this.strict && i === expr.alternatives.length - 1 ? type : stripNull(type)));
        // Any alternative that can be there may be the value, as the transform
        // has it: `k.a | 0` is an Int when `a` is one, and unknown when `a` is
        // a String. The first known type alone let an operation on a later
        // alternative's value be emitted unchecked.
        if (this.strict) {
          return choice(alternatives.filter((t, i) => t.kind !== 'null' || i === alternatives.length - 1));
        }
        const possible = alternatives.filter((t) => t.kind !== 'null');
        return possible.length === 0 ? Types.null : branchType(possible);
      }

      case 'datapath':
        // A datapath is a function from data to a value of unknown type.
        return this.strict ? this.writtenPath(expr.segments) : fnOf(Types.any);

      case 'typedef': {
        return this.withNames((bind) => {
          const scope = new Scope(env);
          const typeScope = new Scope(types);
          for (const definition of expr.definitions) {
            // Each definition sees the ones before it, so `People = [Person]`
            // resolves `Person`.
            const declared = this.typeExprToCheckType(definition.typeExpr, scope, typeScope, next, expr.loc);
            // A type name is callable as a coercion, and it names a structure.
            scope.set(definition.name, fnOf(declared));
            typeScope.set(definition.name, declared);
            bind(definition.name, knownFunction(1, undefined));
          }
          return this.check(expr.body, scope, typeScope, next);
        });
      }

      case 'guard': {
        // A guard holds for everything it guards, so `guard isNotNull(k.a) in
        // k.a + 1` is fine — which is the idiomatic way to handle an optional
        // field in Elo.
        const established = new Set<string>();
        for (const constraint of expr.constraints) {
          this.checkCondition(constraint.condition, env, types, next, expr.guardType, expr.loc);
          for (const path of nonNullPaths(constraint.condition, true)) established.add(path);
        }
        return this.withNarrowing(established, () => this.check(expr.body, env, types, next));
      }
    }
  }

  /**
   * Check a call. Three different things wear the same syntax:
   * a coercion through a declared type, an application of a function in scope,
   * and a stdlib call.
   */
  private checkCall(
    name: string,
    args: Expr[],
    loc: SourceLocation | undefined,
    env: TypeEnv,
    types: TypeNameEnv,
    depth: number
  ): EloType {
    const bound = env.get(name);

    // `_ |> Order` parses to Order(_). The runtime validates and coerces
    // against the declaration, raising if it does not match — so past this
    // point the value provably has the declared shape.
    const declared = types.get(name);
    if (declared) {
      for (const arg of args) this.check(arg, env, types, depth);
      return declared;
    }

    // A name in scope: a function of the program, whose result is whatever
    // its body produced, or a name that is only a call if the standard
    // library has a function called that.
    if (bound) {
      const known = this.knownNames.get(name);
      if (isKnownFunction(known) || (known?.param?.open && !isStandardFunction(name))) {
        const given = args.map((arg) => this.check(arg, env, types, depth));
        const callable = this.reportUnknownFunction(known, `'${name}'`, args.length, loc) && this.reportGiven(known, args, loc);
        if (this.strict) return callable ? this.callFunction(bound, given, depth, loc) : Types.any;
        return (bound.kind === 'fn' && bound.result) || Types.any;
      }
      if (!isStandardFunction(name)) {
        for (const arg of args) this.check(arg, env, types, depth);
        this.report('not-allowed', unknownFunction(`'${name}'`), loc);
        return Types.any;
      }
    }

    // `extract` is validated structurally by the transform, not by its
    // signature: the template must be a string literal and must parse. Mirror
    // both, or the checker would pass what every compiler refuses.
    if (name === 'extract' && args.length === 2) {
      const template = args[1];
      if (template.type !== 'string') {
        this.report(
          'not-allowed',
          `extract() template (2nd argument) must be a string literal`,
          loc
        );
      } else {
        try {
          parseExtractTemplate(template.value);
        } catch (error) {
          this.report('not-allowed', String((error as Error).message), loc);
        }
      }
    }

    // A stdlib call. Lambda arguments get their parameters typed from the
    // arguments to the left, which is how `map(xs, fn(x ~> …))` learns what
    // `x` is.
    const argTypes: EloType[] = [];
    const called = calledOperands(name, args.length);
    for (const [index, arg] of args.entries()) {
      if (arg.type === 'lambda' && !(this.strict && name === 'reduce')) {
        const params = lambdaParamTypes(name, argTypes, arg.params.length);
        argTypes.push(this.checkLambda(arg, params, env, types, depth));
        this.noteKnown(arg);
        continue;
      }
      const type = arg.type === 'lambda' ? this.written(arg, env, types) : this.check(arg, env, types, depth);
      this.noteKnown(arg);
      if (this.strict && called.includes(index) && this.isWritten(type) && this.known.get(arg)?.fn) {
        const params = lambdaParamTypes(name, argTypes, GIVEN[name]);
        argTypes.push(fnOf(name === 'reduce'
          ? this.accumulate(type, params, depth, loc)
          : this.callFunction(type, params, depth, loc)));
      } else argTypes.push(type);
    }

    for (const index of called) {
      if (isSortPath(name, args[index])) continue;
      const what = `Operand ${index + 1} of ${name}()`;
      if (!this.reportUnknownFunction(this.known.get(args[index]), what, GIVEN[name], loc)) return Types.any;
      const refusal = refusalToHand(this.known.get(args[index]));
      if (refusal !== null) {
        this.report('not-allowed', refusal, loc);
        return Types.any;
      }
    }

    const resolved = this.resolve(name, argTypes, 'no-matching-signature', loc);
    // The signature table only knows flat types, so sharpen the result where
    // the argument types say more than it could.
    return this.strict
      ? this.strictResult(name, args, argTypes, refineListResult(name, argTypes, resolved), loc)
      : refineListResult(name, argTypes, resolved);
  }

  /**
   * Check a lambda body with its parameters bound, and report the type of what
   * it returns so a caller like `map` can use it.
   */
  private checkLambda(
    lambda: Lambda,
    paramTypes: EloType[],
    env: TypeEnv,
    types: TypeNameEnv,
    depth: number
  ): EloType {
    return this.withNames((bind) => {
      const scope = new Scope(env);
      const received: Param[] = [];
      lambda.params.forEach((param, index) => {
        scope.set(param, paramTypes[index] ?? Types.any);
        const taken: Param = { open: true };
        received.push(taken);
        bind(param, knownParam(taken));
      });
      const answer = fnOf(this.check(lambda.body, scope, types, depth + 1));
      noteNeeds(lambda, closeParams(received));
      return answer;
    });
  }

  // -------------------------------------------------------------------------
  // Strict typing: what the flat signature table cannot say
  // -------------------------------------------------------------------------

  /**
   * A function written in the program. Its parameters get their types where it
   * is called, so its body is read there and not here.
   */
  private written(lambda: Lambda, env: TypeEnv, types: TypeNameEnv): EloType {
    const { knownNames, narrowed } = this;
    const origin = this.origins++;
    this.closures.set(origin, { lambda, env, types, knownNames, narrowed, answers: new Map() });
    return { kind: 'fn', result: Types.any, origin };
  }

  private writtenPath(segments: readonly (string | number)[]): EloType {
    const origin = this.origins++;
    this.paths.set(origin, segments);
    return { kind: 'fn', result: Types.any, origin };
  }

  /** Whether a value is one of the functions of the program, whichever. */
  private isWritten(fn: EloType): boolean {
    return (fn.members ?? [fn]).every((each) => each.origin !== undefined && this.closures.has(each.origin));
  }

  /**
   * What a function of the program answers when it is given these types: its
   * body is read again for each, and once for the same ones. A choice between
   * functions is each of them.
   */
  private callFunction(fn: EloType, args: EloType[], depth: number, loc?: SourceLocation): EloType {
    const answers = (fn.members ?? [fn]).map((each) => {
      const closure = each.origin === undefined ? undefined : this.closures.get(each.origin);
      // The name of a type: it answers a value of that type, or fails.
      if (closure === undefined) {
        const result = (each.kind === 'fn' && each.result) || Types.any;
        if (isUnknown(result)) this.reportUnresolved('This call is on a function of unknown type', loc);
        return result;
      }
      const key = args.map(typeId).join();
      spend(args.length);
      let answer = closure.answers.get(key);
      if (answer === undefined) {
        const { knownNames, narrowed } = this;
        this.knownNames = closure.knownNames;
        this.narrowed = closure.narrowed;
        try {
          answer = this.checkLambda(closure.lambda, args, closure.env, closure.types, depth).result ?? Types.any;
        } finally {
          this.knownNames = knownNames;
          this.narrowed = narrowed;
        }
        closure.answers.set(key, answer);
      }
      return answer;
    });
    return choice(answers);
  }

  /**
   * What `reduce` answers. The function is given its own answer again, so the
   * type of the accumulator is grown until it holds both the seed and what the
   * function makes of it, and it is unknown when it does not settle.
   */
  private accumulate(fn: EloType, [seed, element]: EloType[], depth: number, loc?: SourceLocation): EloType {
    let accumulator = seed ?? Types.any;
    for (let turn = 0; turn < MAX_ACCUMULATOR_TURNS; turn++) {
      const before = this.diagnostics.length;
      const grown = choice([accumulator, this.callFunction(fn, [accumulator, element], depth, loc)]);
      // A mistake found on the way is one: every type tried is one it can be given.
      if (this.diagnostics.length > before || typeId(grown) === typeId(accumulator)) return grown;
      accumulator = grown;
    }
    this.reportUnresolved('The accumulator of this reduce has no settled type', loc);
    return Types.any;
  }

  /** A function that is part of what the program answers is called by the host, with anything. */
  private checkHandedOut(answer: EloType): void {
    for (const each of typesWithin(answer)) {
      if (each.kind === 'fn' && each.members === undefined && this.isWritten(each)) this.callWithAnything(each.origin!);
    }
  }

  /** In a function that nothing calls, only what is wrong whatever it is given is a mistake. */
  private checkUncalled(): void {
    // It does not run, so what is found of it is not for the compiler.
    this.annotations = new Map();
    // A map visits what is added to it on the way: a function in one of these.
    for (const [origin, closure] of this.closures) {
      if (closure.answers.size > 0) continue;
      const before = this.diagnostics.length;
      this.callWithAnything(origin);
      const found = this.diagnostics.splice(before);
      this.diagnostics.push(...found.filter((diagnostic) => diagnostic.code !== 'unresolved-any'));
    }
  }

  private callWithAnything(origin: number): void {
    const { params, loc } = this.closures.get(origin)!.lambda;
    this.callFunction({ kind: 'fn', result: Types.any, origin }, params.map(() => Types.any), 0, loc);
  }

  /** `<` and its kin order two numbers, two strings, two dates or two durations. */
  private checkOrder(operator: string, left: EloType, right: EloType, loc?: SourceLocation): void {
    if (isUnknown(left) || isUnknown(right)) {
      this.reportUnresolved(`'${operator}' needs known types, got ${describeType(left)} and ${describeType(right)}`, loc);
    } else if (!orderable([left, right])) {
      const absent = orderable([stripNull(left), stripNull(right)]);
      this.report(
        absent ? 'nullable-misuse' : 'operator-type-mismatch',
        `'${operator}' cannot order ${describeType(left)} and ${describeType(right)}` +
        (absent ? `. Handle the null first: 'x | fallback', or guard with isNotNull(x).` : ''),
        loc
      );
    }
  }

  /** What `fetch` finds at the end of a path: null as soon as something on the way is absent. */
  private follow(from: EloType, path: readonly (string | number)[], loc?: SourceLocation): EloType {
    let type = from;
    for (const step of path) {
      if (type.kind === 'null') return Types.null;
      // `fetch` walks any value and never fails: its answer is what is unknown.
      if (isUnknown(type)) return Types.any;
      const present = stripNull(type);
      let read: EloType;
      if (typeof step === 'string') read = this.fieldOf(present, step, loc);
      else if (present.kind === 'array' && present.element) read = nullable(present.element);
      else {
        this.reportUnresolved(`[${step}] reads an element of ${describeType(present)}`, loc);
        return Types.any;
      }
      type = isNullable(type) ? nullable(read) : read;
    }
    return type;
  }

  /** What `patch` answers: the same value, with another type at the end of the path. */
  private patched(type: EloType, path: readonly (string | number)[], value: EloType): EloType {
    // Down the path, then back up it.
    const levels: { object: EloType; key: string }[] = [];
    for (const step of path) {
      if (typeof step !== 'string' || type.kind !== 'object' || type.props === undefined) return Types.any;
      levels.push({ object: type, key: step });
      const prop = type.props.find((each) => each.key === step);
      spend(type.props.length);
      type = prop === undefined || prop.optional ? Types.any : prop.type;
    }
    return levels.reduceRight((inner, { object, key }) => {
      const kept = object.props!.filter((each) => each.key !== key);
      return objectOf([...kept, { key, type: inner, optional: false }], object.extras);
    }, value);
  }

  /** What `merge` answers: the fields of both, and of the second where both have one. */
  private merged(first: EloType, second: EloType): EloType {
    if (first.props === undefined || second.props === undefined) return Types.object;
    spend(first.props.length + second.props.length);
    const props = new Map(first.props.map((prop) => [prop.key, prop]));
    for (const prop of second.props) {
      const under = props.get(prop.key);
      props.set(prop.key, !prop.optional ? prop : {
        key: prop.key,
        type: under ? join([under.type, prop.type]) : prop.type,
        optional: under ? under.optional : true,
      });
    }
    const closed = [first, second].every((object) => typeof object.extras === 'string');
    return objectOf([...props.values()], closed ? 'closed' : Types.any);
  }

  /** Sharpens the answer of a standard function, and refuses what it cannot take. */
  private strictResult(
    name: string,
    args: Expr[],
    given: EloType[],
    resolved: EloType,
    loc?: SourceLocation
  ): EloType {
    const list = given[0];
    const element = list?.kind === 'array' ? list.element : undefined;
    const answer = given[1]?.result;
    const refuse = (what: string): EloType => {
      this.report('no-matching-signature', what, loc);
      return Types.any;
    };
    /** Refuses elements, or what is made of them, that are not of these kinds. */
    const holds = (type: EloType | undefined, fits: (type: EloType) => boolean, needs: string): boolean => {
      if (type === undefined || isUnknown(type)) {
        // The empty list written in the program has no element to be wrong.
        const written = args[0].type === 'array' && args[0].elements.length === 0;
        if (!written) this.reportUnresolved(`${name} needs a known element type`, loc);
        return written;
      }
      if (fits(type)) return true;
      refuse(`${name} needs ${needs}, got ${describeType(type)}`);
      return false;
    };
    const ordered = (type: EloType) => orderable([type]);

    switch (name) {
      case 'fail':
        return NEVER;

      case 'split':
        return arrayOf(Types.string);

      case 'extract':
        return args[1].type === 'string' ? extracted(args[1].value) : resolved;

      case 'indexOf':
        return nullable(Types.int);

      case 'first':
      case 'last':
      case 'at':
        return element ? nullable(element) : Types.any;

      case 'find':
      case 'any':
      case 'all':
      case 'filter': {
        if (!holds(answer, (type) => type.kind === 'bool', 'a Bool answer')) return resolved;
        if (name === 'find') return element ? nullable(element) : Types.any;
        if (name === 'filter' && element && this.keepsNoNull(args[1])) return arrayOf(stripNull(element));
        return resolved;
      }

      case 'sort':
        holds(element, ordered, 'elements that can be ordered');
        return resolved;

      case 'sortBy': {
        const path = args[1].type === 'datapath' && element ? this.follow(element, args[1].segments, loc) : undefined;
        holds(path ?? answer, ordered, 'keys that can be ordered');
        return resolved;
      }

      case 'join':
        holds(element, (type) => isAlways(type, ['string', 'int', 'float', 'bool']), 'elements that are texts');
        return resolved;

      case 'min':
      case 'max':
        if (given.length !== 1) return resolved;
        return holds(element, ordered, 'elements that can be ordered') && element ? nullable(element) : Types.any;

      case 'avg':
        holds(element, isNumber, 'numbers');
        return nullable(Types.float);

      case 'sum': {
        if (given.length === 1) return holds(element, isNumber, 'numbers') && element ? element : Types.int;
        if (element === undefined || isUnknown(element) || isUnknown(given[1])) return resolved;
        const total = this.resolve('add', [given[1], element], 'no-matching-signature', loc);
        return choice([given[1], total]);
      }

      case 'reduce':
        return given[2]?.result ?? Types.any;

      case 'fetch': {
        if (args[1].type === 'string') return this.follow(list, [args[1].value], loc);
        if (given[1].kind === 'object' && given[1].props !== undefined) {
          const paths = given[1].props.map((prop) => ({ ...prop, type: this.fetched(list, prop.type, loc) ?? Types.any }));
          return objectOf(paths, 'closed');
        }
        return this.fetched(list, given[1], loc) ?? resolved;
      }

      case 'patch': {
        const path = given[1].origin === undefined ? undefined : this.paths.get(given[1].origin);
        return path ? this.patched(list, path, given[2]) : resolved;
      }

      case 'merge':
        return this.merged(given[0], given[1]);

      default:
        return resolved;
    }
  }

  /** What `fetch` answers for one of the paths of the program, or for a choice between some. */
  private fetched(from: EloType, path: EloType, loc?: SourceLocation): EloType | undefined {
    const paths = (path.members ?? [path]).map((each) =>
      each.origin === undefined ? undefined : this.paths.get(each.origin));
    if (paths.some((each) => each === undefined)) return undefined;
    return choice(paths.map((each) => this.follow(from, each!, loc)));
  }

  /** Whether a predicate written in place refuses null: `fn(x ~> isNotNull(x))`. */
  private keepsNoNull(predicate: Expr): boolean {
    return predicate.type === 'lambda' && nonNullPaths(predicate.body, true).has(predicate.params[0]);
  }

  /**
   * Read a field off a value.
   *
   * A declared schema makes this checkable: a field it does not declare cannot
   * be read, because extras are either rejected (`closed`) or stripped from
   * the coerced value (`...`). Only typed extras (`...: T`) allow one, at that
   * type. This catches the worst class of mistake in practice, since an
   * undeclared field fails silently at runtime — `undefined` in JavaScript,
   * `nil` in Ruby, `NULL` in SQL — rather than raising.
   */
  private fieldOf(object: EloType, property: string, loc?: SourceLocation): EloType {
    // A union is readable only if every member can be read.
    if (object.members !== undefined) {
      // One answer per union and field: a read costs every member, and a program
      // reads the same field as often as it is long. A read that reports is not
      // kept, so that each place is reported.
      const kept = this.unionFields.get(object)?.get(property);
      if (kept !== undefined) return kept;
      const before = this.reportsMade;
      spend(object.members.length);
      const read = join(object.members.map((member) =>
        // A field of null is null, which its use is asked to handle.
        this.strict && member.kind === 'null' ? Types.null : this.fieldOf(member, property, loc)));
      if (this.reportsMade === before) {
        let row = this.unionFields.get(object);
        if (row === undefined) this.unionFields.set(object, (row = new Map()));
        row.set(property, read);
      }
      return read;
    }

    if (isUnknown(object)) {
      this.reportUnresolved(`'.${property}' reads a field of a value of unknown type`, loc);
      return Types.any;
    }

    if (object.kind === 'object') {
      // An object of unknown shape says nothing about its fields, which is
      // what `Object` on its own is.
      if (object.props === undefined) {
        this.reportUnresolved(`'.${property}' reads a field of an object of unknown shape`, loc);
        return Types.any;
      }

      // `propertyType` answers what a read produces — including the `T|Null`
      // of an optional field, which is the author's own statement that it may
      // be absent, and the type of a typed extra.
      if (declaresProperty(object, property) || (object.extras !== undefined && typeof object.extras !== 'string')) {
        return propertyType(object, property);
      }

      const known = declaredFields(object);
      const why =
        object.extras === 'ignored'
          ? 'extra attributes are allowed in but stripped from the coerced value'
          : 'the schema is closed';
      this.report(
        'unknown-field',
        `'${property}' is not a field of ${describeType(object)}: ${why}.${known}`,
        loc
      );
      return Types.any;
    }

    // `xs.0` reaches an element; the transform allows member access on a list
    // and the index is not known statically.
    if (object.kind === 'array') {
      if (!this.strict) return Types.any;
      if (/^\d+$/.test(property)) return nullable(object.element ?? Types.any);
      // Falls through: a list has elements and no fields.
    }

    // The transform permits member access on data only (`any`, `object`,
    // `array`); on anything else it is an error there too — but it only knows
    // the type when it is written literally. Having followed a declaration,
    // the checker knows it far more often.
    this.report(
      'invalid-member-access',
      `'.${property}' is not available on ${describeType(object)}. ` +
      `Use a stdlib function instead (for example 'start(interval)', not 'interval.start').`,
      loc
    );
    return Types.any;
  }

  /**
   * Look up a call and report it when the type table cannot justify it.
   *
   * The checks are ordered by what `any` can and cannot excuse. A wrong name
   * and a wrong argument count are wrong whatever the arguments turn out to
   * be, so they are reported even for opaque arguments; only the *types* of a
   * call become unknowable, and that is where `any` buys silence.
   */
  private resolve(
    name: string,
    argTypes: EloType[],
    code: DiagnosticCode,
    loc?: SourceLocation,
    operator?: string
  ): EloType {
    const known = eloTypeDefs.signaturesOf(name);
    if (known.length === 0) {
      this.report(
        'unknown-function',
        `Unknown function ${formatSignature(name, argTypes)}`,
        loc
      );
      return Types.any;
    }

    const sameArity = known.filter((sig) => sig.length === argTypes.length);
    if (sameArity.length === 0) {
      const arities = [...new Set(known.map((sig) => sig.length))].sort().join(' or ');
      this.report(
        'wrong-arity',
        `${name} takes ${arities} argument(s), got ${argTypes.length}`,
        loc
      );
      return Types.any;
    }

    // A union argument must work for every member it could be: that is what
    // makes `{ x: Int|String }` safe to use rather than merely permitted.
    const combinations = expandUnions(argTypes);
    if (combinations) {
      const results: EloType[] = [];
      for (const combination of combinations) {
        const flat = combination;
        if (!eloTypeDefs.has(name, flat)) {
          if (flat.some((t) => t.kind === 'any')) {
            // The table has no signature for this name on an unknown argument,
            // so the call needs a concrete type and we cannot tell whether it
            // has one. Note this never fires for a function that genuinely
            // accepts anything — isNull, typeOf, assert all declare `any`
            // signatures and resolve above.
            this.reportUnresolved(
              `${name} needs a known argument type, got ${argTypes.map(describeType).join(', ')}`,
              loc
            );
            results.push(Types.any);
            continue;
          }
          const where = operator ? `operator '${operator}'` : name;

          // When the member that fails is the Null of a value that *may* be
          // absent, the author's mistake is not the types — it is the missing
          // null handling, and that is what to say. A definitely-null argument
          // (a `null` literal) is an ordinary type mismatch, so it is reported
          // as one.
          if (combination.some(isNullable) && argTypes.some((t) => t.members !== undefined && isNullable(t))) {
            this.report(
              'nullable-misuse',
              `${where} does not accept a value that may be null ` +
              `(${argTypes.map(describeType).join(', ')}). ` +
              `Handle the null first: 'x | fallback', or guard with isNotNull(x).`,
              loc
            );
            return Types.any;
          }

          this.report(
            code,
            `No signature of ${where} accepts ${formatSignature(name, flat)}` +
            (combination.length === argTypes.length && argTypes.some((t) => t.members !== undefined)
              ? ` (from ${argTypes.map(describeType).join(', ')})`
              : '') +
            `. Known: ${sameArity.map((sig) => formatSignature(name, sig)).join(', ')}`,
            loc
          );
          return Types.any;
        }
        results.push(eloTypeDefs.lookup(name, flat));
      }
      return join(results);
    }

    // Too many combinations to be worth exploring: fall back to the flat types.
    this.reportUnresolved(`${name} is given values of too many types to follow`, loc);
    return eloTypeDefs.lookup(name, argTypes);
  }

  /**
   * A condition must be a Bool. Elo has no truthiness: the targets disagree
   * about what a non-boolean condition means (SQL rejects `NOT 42` outright),
   * so requiring Bool is what keeps a program portable.
   */
  private checkCondition(
    expr: Expr,
    env: TypeEnv,
    types: TypeNameEnv,
    depth: number,
    context: string,
    enclosing?: SourceLocation
  ): void {
    const type = this.check(expr, env, types, depth);
    if (isUnknown(type) || type.kind === 'bool') return;
    this.report(
      'non-bool-condition',
      `${context} condition must be Bool, got ${describeType(type)}`,
      // Point at the condition when it carries a position, otherwise at the
      // `if`/`guard` keyword that introduced it.
      expr.loc ?? enclosing
    );
  }

  /**
   * Turn a type expression into a checker type, reporting what it cannot
   * resolve, and checking any predicates it carries.
   */
  private typeExprToCheckType(
    typeExpr: TypeExpr,
    env: TypeEnv,
    types: TypeNameEnv,
    depth: number,
    loc?: SourceLocation
  ): EloType {
    // Type expressions nest in parallel to value expressions, and a schema can
    // be nested arbitrarily deep. Count each level against the same guard so a
    // hostile declaration raises rather than overflowing the host stack.
    if (depth > this.maxDepth) {
      this.report('nesting-too-deep', `Maximum expression depth exceeded (${this.maxDepth}): ${raise('maxDepth')}`, loc);
      return Types.any;
    }
    const next = depth + 1;

    switch (typeExpr.kind) {
      case 'type_ref': {
        const builtin = ownEntry(BUILTIN_TYPES, typeExpr.name);
        if (builtin) return builtin;
        const named = types.get(typeExpr.name);
        if (named) return named;
        // The transform raises here; the checker records it and carries on so
        // the rest of the expression is still checked.
        this.report('unknown-type', `Unknown type selector: '${typeExpr.name}'`, loc);
        return Types.any;
      }

      case 'type_schema': {
        const props: SchemaProp[] = typeExpr.properties.map((prop) => ({
          key: prop.key,
          type: this.typeExprToCheckType(prop.typeExpr, env, types, next, loc),
          optional: prop.optional ?? false,
        }));
        let extras: Extras;
        if (typeExpr.extras === undefined || typeExpr.extras === 'closed') {
          extras = 'closed';
        } else if (typeExpr.extras === 'ignored') {
          extras = 'ignored';
        } else {
          extras = this.typeExprToCheckType(typeExpr.extras, env, types, next, loc);
        }
        return objectOf(props, extras);
      }

      case 'subtype_constraint': {
        const base = this.typeExprToCheckType(typeExpr.baseType, env, types, next, loc);
        // The constrained variable has the base type, so a predicate that
        // misuses it is reportable — `Int(i | upper(i))` is not a valid
        // constraint.
        const scope = new Scope(env);
        scope.set(typeExpr.variable, base);
        this.withNames((bind) => {
          bind(typeExpr.variable, undefined);
          this.checkConstraints(typeExpr.constraints, scope, types, next);
        });
        return base;
      }

      case 'array_type':
        return {
          kind: 'array',
          element: this.typeExprToCheckType(typeExpr.elementType, env, types, next, loc),
        };

      case 'union_type':
        return join(
          typeExpr.types.map((member) => this.typeExprToCheckType(member, env, types, next, loc))
        );
    }
  }

  private checkConstraints(
    constraints: Constraint[],
    env: TypeEnv,
    types: TypeNameEnv,
    depth: number
  ): void {
    for (const constraint of constraints) {
      this.checkCondition(constraint.condition, env, types, depth, 'constraint');
    }
  }

  /**
   * Run a check with extra paths known to be non-null, then put the previous
   * narrowing back. The walk is depth-first, so a save/restore around the
   * narrowed region is all the bookkeeping needed.
   */
  private withNarrowing<T>(paths: ReadonlySet<string>, run: () => T): T {
    if (paths.size === 0) return run();
    const previous = this.narrowed;
    this.narrowed = new NameScope(previous, paths);
    try {
      return run();
    } finally {
      this.narrowed = previous;
    }
  }

  /**
   * Report a reliance on something unknown — but only in strict mode, where
   * the author has asked to be told.
   */
  private reportUnresolved(message: string, loc?: SourceLocation): void {
    if (!this.strict) return;
    this.report(
      'unresolved-any',
      `${message}. Coerce the input through a declared type (for example ` +
      `'let X = { … } in _ |> X') so the checker can see it.`,
      loc
    );
  }

  private report(code: DiagnosticCode, message: string, loc?: SourceLocation): void {
    // A program can be wrong in the same way as often as it is long, and on a
    // union once per member each time: the list was uses times members, each
    // with its text. Nobody reads past the first thousand of a kind, and a
    // compile reads the first.
    this.reportsMade++;
    if (this.strict) {
      // A function is read once per call: what is wrong in it is said once.
      const key = saying({ code, message, loc });
      if (this.said.has(key)) return;
      if (this.said.size < 10 * MAX_REPORTED_PER_CODE) this.said.add(key);
    }
    const reported = (this.reported.get(code) ?? 0) + 1;
    this.reported.set(code, reported);
    if (reported > MAX_REPORTED_PER_CODE) return;
    this.diagnostics.push(loc ? { severity: 'error', code, message, loc }
                              : { severity: 'error', code, message });
  }
}

/**
 * The source text of a syntactic access path — `order.customer.name` — or null
 * when the expression is not one.
 *
 * Narrowing is keyed on this, which is why it is syntactic: two spellings of
 * the same value are two paths, and only the one the author null-checked is
 * narrowed. That is the limit of the flow sensitivity, and it is a deliberate
 * one.
 */
// Iterative, not recursive: `pathOf` runs on the outermost node of a member
// chain, over its whole depth, and does so before the per-node depth guard can
// fire — so a recursion here overflows the native stack on a hostile-depth
// chain (`_.a.a.a…`) rather than letting the guard reject it. A loop walks the
// same `.object` spine in constant stack.
function pathOf(expr: Expr): string | null {
  const properties: string[] = [];
  let current: Expr = expr;
  while (current.type === 'member_access') {
    properties.push(current.property);
    current = current.object;
  }
  if (current.type !== 'variable') return null;
  let path = current.name;
  for (let i = properties.length - 1; i >= 0; i--) {
    path += `.${properties[i]}`;
  }
  return path;
}

/**
 * The paths a condition establishes are not null, when it holds (`positive`)
 * or when it does not.
 *
 *     isNotNull(k.a)                     holds      -> k.a is not null
 *     isNull(k.a)                        fails      -> k.a is not null
 *     isNotNull(k.a) && isNotNull(k.b)   holds      -> both
 *
 *     isNull(k.a) || isNull(k.b)         fails      -> both
 *     !c                                 holds      -> what c establishes when it fails
 *
 * Anything else yields nothing.
 */
function nonNullPaths(condition: Expr, positive: boolean): ReadonlySet<string> {
  const paths = new Set<string>();
  collectNonNullPaths(condition, positive, paths);
  return paths;
}

function collectNonNullPaths(condition: Expr, positive: boolean, into: Set<string>): void {
  // Iterative over an explicit worklist, not recursive: a long `a && b && c …`
  // condition is a deep binary spine, and recursing it overflows the native
  // stack on hostile input before the per-node depth guard can reject it.
  // `a && b` holds only if both do, and `a || b` fails only if both do, so in
  // these two cases both sides' knowledge applies.
  const worklist: { node: Expr; positive: boolean }[] = [{ node: condition, positive }];
  while (worklist.length > 0) {
    const { node, positive } = worklist.pop()!;
    if (node.type === 'function_call' && node.args.length === 1) {
      const wanted = positive ? 'isNotNull' : 'isNull';
      if (node.name === wanted) {
        const path = pathOf(node.args[0]);
        if (path) into.add(path);
      }
    } else if (node.type === 'unary' && node.operator === '!') {
      worklist.push({ node: node.operand, positive: !positive });
    } else if (node.type === 'binary' && node.operator === (positive ? '&&' : '||')) {
      worklist.push({ node: node.left, positive }, { node: node.right, positive });
    }
  }
}

/** What `extract` answers: a text for each placeholder of the template, and null when it does not match. */
function extracted(template: string): EloType {
  try {
    const { fields } = parseExtractTemplate(template);
    return objectOf(fields.map((key) => ({ key, type: Types.string, optional: true })), 'closed');
  } catch {
    // A template that does not parse is reported where the call is checked.
    return Types.any;
  }
}

/** The type of a choice in strict typing: every type it may have, and none for a branch that fails. */
function choice(types: readonly EloType[]): EloType {
  const possible = types.filter((type) => type !== NEVER);
  return possible.length === 0 ? NEVER : join(possible);
}

/**
 * Every combination of union members across the argument list, or null when
 * there are too many to explore.
 */
function expandUnions(argTypes: EloType[]): EloType[][] | null {
  let total = 1;
  for (const type of argTypes) {
    if (type.members !== undefined) total *= type.members.length;
    if (total > MAX_UNION_COMBINATIONS) return null;
  }

  let combinations: EloType[][] = [[]];
  for (const type of argTypes) {
    const options = type.members ?? [type];
    const grown: EloType[][] = [];
    for (const combination of combinations) {
      for (const option of options) grown.push([...combination, option]);
    }
    combinations = grown;
  }
  return combinations;
}

/**
 * What a higher-order list function binds its lambda's parameters to.
 *
 * `map([1, 2], fn(x ~> …))` can say that `x` is an Int, which is what closes
 * the "lambda parameters are always `any`" hole for the common case.
 */
function lambdaParamTypes(name: string, earlier: EloType[], arity: number): EloType[] {
  const elementOf = (type: EloType | undefined): EloType =>
    type && type.kind === 'array' && type.element ? type.element : Types.any;

  switch (name) {
    case 'map':
    case 'filter':
    case 'find':
    case 'sortBy':
    case 'any':
    case 'all':
      // (list, fn(element ~> …))
      return [elementOf(earlier[0])];

    case 'reduce':
      // (list, seed, fn(accumulator, element ~> …))
      return [earlier[1] ?? Types.any, elementOf(earlier[0])];

    default:
      return new Array(arity).fill(Types.any);
  }
}

/**
 * Sharpen a result the flat signature table could not express.
 *
 * Every refinement here must project to the same `EloType` the table returned
 * — it may only add precision, never contradict. A unit test asserts exactly
 * that, which is what keeps this from becoming a second, divergent type table.
 */
function refineListResult(name: string, argTypes: EloType[], resolved: EloType): EloType {
  const list = argTypes[0];
  if (!list || list.kind !== 'array') return resolved;
  if (resolved.kind !== 'array' && resolved.kind !== 'any') return resolved;
  // A list of unknown element type refines to nothing.
  const element = list.element;
  if (element === undefined) return resolved;

  switch (name) {
    // The list comes back with its element type intact.
    case 'sort':
    case 'reverse':
    case 'unique':
    case 'filter':
    case 'sortBy':
      return list;

    // An element comes out.
    case 'first':
    case 'last':
    case 'min':
    case 'max':
    case 'sum':
    case 'find':
      return argTypes.length === 1 || name === 'find' ? element : resolved;

    case 'at':
      return element;

    // The lambda decides the element type of the result.
    case 'map': {
      const fn = argTypes[1];
      return fn && fn.kind === 'fn' ? arrayOf(fn.result ?? Types.any) : resolved;
    }

    // One level of nesting comes off.
    case 'flat':
      return element.kind === 'array' ? element : resolved;

    default:
      return resolved;
  }
}

/**
 * Operator to function name. Must agree with the transform's own maps, which
 * is what the cross-check test verifies.
 */
const BINARY_OPS: Record<string, string> = {
  '+': 'add',
  '-': 'sub',
  '*': 'mul',
  '/': 'div',
  '%': 'mod',
  '^': 'pow',
  '<': 'lt',
  '>': 'gt',
  '<=': 'lte',
  '>=': 'gte',
  '==': 'eq',
  '!=': 'neq',
  '&&': 'and',
  '||': 'or',
};

/** The operators that need an order between their operands. */
const ORDERINGS: ReadonlySet<string> = new Set(['lt', 'gt', 'lte', 'gte']);

const UNARY_OPS: Record<string, string> = {
  '-': 'neg',
  '+': 'pos',
  '!': 'not',
};

/**
 * Temporal keyword to its type. TOMORROW and YESTERDAY are date arithmetic, so
 * they stay Dates; the period boundaries are instants, so they are Datetimes.
 */
const TEMPORAL_KEYWORD_TYPES: Record<string, EloType> = {
  TODAY: Types.date,
  TOMORROW: Types.date,
  YESTERDAY: Types.date,
  NOW: Types.datetime,
  SOD: Types.datetime,
  EOD: Types.datetime,
  SOW: Types.datetime,
  EOW: Types.datetime,
  SOM: Types.datetime,
  EOM: Types.datetime,
  SOQ: Types.datetime,
  EOQ: Types.datetime,
  SOY: Types.datetime,
  EOY: Types.datetime,
  BOT: Types.datetime,
  EOT: Types.datetime,
};

/**
 * The type names usable in a type expression. This list must match
 * `BUILTIN_TYPE_SELECTORS` in transform.ts exactly: a name the checker accepts
 * and the transform rejects is the worst kind of divergence, since
 * The check would pass and compilation would then fail. `.` parses as `Any`.
 *
 * Interval is deliberately absent: it is a selector *function*, not a schema
 * type, because no target has a parser for it (done/0173). A name admitted
 * here without one compiles to a reference that does not exist.
 */
/** The names above, for the test that pins them to the transform's list. */
export const BUILTIN_TYPE_NAMES: readonly string[] = Object.keys(BUILTIN_TYPES);

// Re-exported so a host can work with the checker's richer types without
// reaching into an internal module.
export type { TypeAnnotations } from './types';
export type { EloType } from './types';
export { describeType, structurallyEquals as typesEqual } from './types';
/**
 * There is one type now, so there is nothing to project onto: a type's `kind`
 * *is* what dispatch sees. Kept so a host that called it still compiles.
 *
 * @deprecated the type it would return is the type it was given
 */
export function projectType(type: EloType): EloType {
  return type;
}
/**
 * @deprecated `EloType` is the checker's type and the compiler's; this alias
 * is kept for hosts that named the old one.
 */
export type CheckType = EloType;
