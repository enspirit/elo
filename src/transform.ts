/**
 * AST to IR transformation
 *
 * Transforms the parsed AST into a typed intermediate representation.
 * This phase:
 * - Assigns types to literals
 * - Rewrites operators as typed function calls
 * - Rewrites temporal keywords as function calls
 * - Tracks variable types through let bindings
 */

import { assertNesting } from './nesting';
import { Expr, assertNoTimezone, locate } from './ast';
import {
  IRExpr,
  IRTypeExpr,
  irInt,
  irFloat,
  irBool,
  irNull,
  irString,
  irDate,
  irDateTime,
  irDuration,
  irObject,
  irArray,
  irVariable,
  irCall,
  irApply,
  irLet,
  irMemberAccess,
  irIf,
  irLambda,
  irAlternative,
  irDataPath,
  irTypeDef,
  irTypeRef,
  irTypeSchema,
  irSubtypeConstraint,
  irArrayType,
  irUnionType,
  irGuard,
  inferType,
  commonElementType,
  typeExprType,
} from './ir';
import { TypeExpr } from './ast';
import { Bindings, NameScope, Names, Scope } from './scope';
import { EloType, Types, branchType, TypeKind, TypeAnnotations, distinctKeys, fnOf, propertyType, unionsOf } from './types';
import { eloTypeDefs } from './typedefs';
import {
  Known,
  calledOperands,
  GIVEN,
  isKnownFunction,
  isSortPath,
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
import { refuseMissingSignature } from './typecheck';
import { givenElements, isHeld, noteHeld, sameElements } from './held';
import { parseExtractTemplate } from './extract';
import { Work } from './work';
import { Limits, limitsOf, raise } from './limits';
import { assertAst } from './ast-validator';

const FORBIDDEN_MEMBERS: ReadonlySet<string> = new Set([
  'constructor',
  '__proto__',
  'prototype',
  '__defineGetter__',
  '__defineSetter__',
  '__lookupGetter__',
  '__lookupSetter__',
]);

/**
 * Type environment: maps variable names to their inferred types
 */
export type TypeEnv = Bindings<EloType>;

/**
 * Set of function names currently being defined (to detect recursion)
 */
type DefiningSet = Names;

/**
 * Options for the transform function
 */
export interface TransformOptions {
  /** The same as `limits.maxDepth`, which it wins over. */
  maxDepth?: number;
  /** The limits of this compile, where they differ from the defaults: see `Limits`. */
  limits?: Partial<Limits>;
  /**
   * If true, allow undefined variables (for SQL where they represent column names).
   * If false (default), undefined variables throw an error to prevent access to host globals.
   */
  allowUndefinedVariables?: boolean;
  /**
   * Types the checker found, keyed on AST node identity.
   *
   * Consulted only where the transform's own inference says `any`, so the
   * emission can get more precise and never less. Without it the transform
   * behaves exactly as it always did, which is what keeps the compile path
   * independent of the checker.
   */
  types?: TypeAnnotations;
  /**
   * Dispatch every call as though no operand type were known.
   *
   * The mirror of `types`, and the other end of the same axis: that
   * compiles with the most type information available, this with the least.
   * The two must agree, because they are two emissions of one semantics — and
   * where they have not agreed, the difference has been a security bug. The
   * unbounded `String * Int` on Ruby, the `at()` sandbox escape, the `%` that
   * ran `sprintf`: each lived in an `any` implementation whose typed twin was
   * correct.
   *
   * Only the *dispatch* changes. Node types are still inferred, so an emitter
   * that reads the shape of its operands — the element type SQL casts an empty
   * array to, the branch types COALESCE needs — sees what it always saw. What
   * changes is which stdlib implementation answers the call.
   */
  forceDynamic?: boolean;
  /** The input was declared: see `readInput` in `input.ts`, which says so. */
  input?: InputReading;
}

/** How the input of a program with a declared input type is read. */
export interface InputReading {
  /** The name of the type definition the input is read by; absent when nothing is read (`Any`). */
  typeName?: string;
  /** The input is taken to be of that type, and is not read by it. */
  trusted: boolean;
}

/**
 * Everything the walk needs that does not change as it descends. `depth` stays
 * a parameter because it does.
 */
interface TransformContext {
  maxDepth: number;
  allowUndefinedVariables: boolean;
  types?: TypeAnnotations;
  forceDynamic: boolean;
  /**
   * The name each bound Elo name is emitted under, innermost binding last.
   *
   * A local bound inside the scope of the same name is emitted under a fresh
   * one — `x__2` for the inner `x` of `let x = 1 in let x = x + 1 in x`.
   * Without that, every target got shadowing wrong in its own way: a
   * JavaScript `const x = x + 1` reads the `x` it is declaring, a Ruby or
   * Python assignment overwrites the outer binding for the rest of the
   * expression, a type definition cannot build on the one it shadows, and a
   * lambda bound to a shadowing name looked like a call to itself. One name
   * stands for one thing, in every target.
   */
  renames: Map<string, string[]>;
  /** Emitted names in scope, each mapped to the Elo name it stands for. */
  inScope: Map<string, string>;
  /** Emitted names in scope that are bound to a function or to an object holding one. */
  knownNames: Map<string, Known>;
  /** The declared input, when there is one: only then is anything held (`held.ts`). */
  input?: InputReading;
  /** The type each emitted name in scope is held to, for the names that are. */
  heldNames: Map<string, EloType>;
  /** The types the parameters of a function written in a call are held to. */
  givenTo: Map<Expr, { index: number; type: EloType }>;
  /** The visits of this transform, counted: see `Work`. */
  work: Work;
  /**
   * Every name a type definition has been emitted under *anywhere* in the
   * program, including scopes already closed.
   *
   * A `let` binding is a local in all four targets, so two sibling bindings of
   * one name are fine and keep it — `inScope` forgetting a closed scope is
   * exactly right for them. A type definition is not a local: Ruby emits
   * `T = ->(v) { … }`, an uppercase name, which is a *constant* in the
   * enclosing scope, and Python emits `T := …`, which assigns in the enclosing
   * function. So the second of two siblings overwrites the first, and a lambda
   * built under the first sees the second when it is finally called.
   *
   * A type name therefore has to be unused in the whole program rather than
   * merely in the scopes enclosing it, which is what this remembers. Nothing
   * is ever removed from it.
   */
  typeNames: Set<string>;
  /**
   * The next suffix `unusedName` tries for each base name. The scan resumes
   * here instead of at 2, which is what keeps N same-name definitions linear.
   * Candidates below it were taken when they were examined. A name taken by a
   * binding whose scope has since closed is free again, and is not reused: the
   * emitted name can then differ from a scan from 2, but it never clashes.
   */
  nextSuffix: Map<string, number>;
  /**
   * What each type definition in scope stands for, by the name it is emitted
   * under — which is the name an `IRTypeRef` carries, so `typeExprType` can
   * resolve a definition that builds on an earlier one.
   */
  typeShapes: Map<string, EloType>;
  /** How many types each type of the program is, written out: see `typeSize`. */
  typeSizes: Map<string, number>;
  limits: Limits;
}

/**
 * Transform an AST expression into IR
 *
 * A call whose argument types are known and match no signature in the table is
 * refused here, before anything is emitted — this is the one place all four
 * compilers go through, and inferring the types is what this phase is for.
 * See `refuseMissingSignature`.
 */
export function transform(
  expr: Expr,
  env: TypeEnv = new Map(),
  defining: DefiningSet = new Set(),
  options: TransformOptions = {}
): IRExpr {
  // The one place an AST enters the compiler. A value that is not an Elo AST
  // (a programmatic AST can carry anything where the parser would put a
  // string) is refused here, before anything reads it. See src/ast-validator.
  const limits = limitsOf(options.limits);
  unionsOf(limits);
  assertAst(expr, { maxValues: limits.maxAstValues });
  assertNesting(expr, limits);
  refuseMissingSignature(expr, {
    limits: options.limits,
    maxDepth: options.maxDepth,
    // A bare name is a column reference in SQL, so the checker must not be
    // stricter than the compiler about it. Same flag, same reason.
    allowUndefinedVariables: options.allowUndefinedVariables ?? false,
  });
  const ctx: TransformContext = {
    maxDepth: options.maxDepth ?? limits.maxDepth,
    allowUndefinedVariables: options.allowUndefinedVariables ?? false,
    types: options.types,
    forceDynamic: options.forceDynamic ?? false,
    renames: new Map(),
    inScope: new Map(),
    knownNames: new Map(),
    input: options.input,
    heldNames: new Map(),
    givenTo: new Map(),
    typeNames: new Set(),
    nextSuffix: new Map(),
    typeShapes: new Map(),
    typeSizes: new Map(),
    limits,
    work: new Work('the transform', limits.maxWorkPerNode),
  };
  return transformWithDepth(expr, env, defining, 0, ctx);
}

/**
 * The operand types a call dispatches on.
 *
 * Normally what the transform inferred. Under `forceDynamic`, `any` — so every
 * call is answered by the implementation that assumes nothing, which is the
 * one the typed path never exercises. See `TransformOptions.forceDynamic`.
 */
function dispatchTypes(args: IRExpr[], ctx: TransformContext): EloType[] {
  return ctx.forceDynamic ? args.map(() => Types.any) : args.map(inferType);
}

/**
 * The name a bound Elo name is emitted under, where the walk currently is.
 */
function emittedName(name: string, ctx: TransformContext): string {
  const stack = ctx.renames.get(name);
  return stack === undefined || stack.length === 0 ? name : stack[stack.length - 1];
}

/**
 * A name of the `x__2` family that nothing in scope answers to, and that no
 * type definition has ever been emitted under.
 */
function unusedName(name: string, env: TypeEnv, ctx: TransformContext): string {
  for (let suffix = ctx.nextSuffix.get(name) ?? 2; ; suffix++) {
    const candidate = `${name}__${suffix}`;
    if (!env.has(candidate) && !ctx.inScope.has(candidate) && !ctx.typeNames.has(candidate)) {
      ctx.nextSuffix.set(name, suffix + 1);
      return candidate;
    }
  }
}

/**
 * What to emit for a local — a `let` binding or a type definition.
 *
 * A local shares its scope with what surrounds it in all four targets, so one
 * that shadows is emitted under a fresh name. `_` counts as taken: it is the
 * input, and it is in scope everywhere.
 *
 * Opening the binding is the caller's business, because when it happens is the
 * whole point: a local's value is walked *before* the local comes into scope.
 */
function localName(name: string, env: TypeEnv, ctx: TransformContext): string {
  const taken = name === '_' || env.has(name) || ctx.inScope.has(name);
  return taken ? unusedName(name, env, ctx) : name;
}

/**
 * What to emit for a type definition.
 *
 * Like a local, except that the name must be unused in the *whole program*
 * rather than only in the scopes enclosing it: a type definition is a constant
 * in Ruby and an enclosing-function assignment in Python, so two siblings of
 * one name would be one name, and a lambda built under the first would see the
 * second. See `TransformContext.typeNames`.
 */
function typeDefName(name: string, env: TypeEnv, ctx: TransformContext): string {
  const taken = ctx.typeNames.has(name) || name === '_' || env.has(name) || ctx.inScope.has(name);
  const emitted = taken ? unusedName(name, env, ctx) : name;
  ctx.typeNames.add(emitted);
  return emitted;
}

/**
 * What to emit for a lambda parameter.
 *
 * A parameter opens a scope of its own in every target, so it keeps its name
 * even when it shadows one: nothing inside it can name what it shadows
 * anyway. It needs a fresh name only where its name already stands for
 * something else, which is to say for a name this transform generated.
 */
function paramName(name: string, env: TypeEnv, ctx: TransformContext): string {
  const standsFor = ctx.inScope.get(name);
  return standsFor !== undefined && standsFor !== name ? unusedName(name, env, ctx) : name;
}

/** Puts `emitted` in scope as the emission of `name`, until closeBindings. */
function openBinding(name: string, emitted: string, ctx: TransformContext): void {
  const stack = ctx.renames.get(name);
  if (stack === undefined) {
    ctx.renames.set(name, [emitted]);
  } else {
    stack.push(emitted);
  }
  ctx.inScope.set(emitted, name);
}

const KNOWN = new WeakMap<IRExpr, Known>();

/** Whether a node is a function the program wrote, and not one of its host. */
export function isFunctionOfProgram(ir: IRExpr): boolean {
  return isKnownFunction(KNOWN.get(ir));
}

/**
 * Records what a node just built is known to be, from what its operands were
 * recorded as. One step per node, as the node is built: nothing here walks.
 */
function noteKnown(ir: IRExpr, ctx: TransformContext): void {
  const known = knownOf(ir, (operand) => KNOWN.get(operand), (name) => ctx.knownNames.get(name));
  if (known !== undefined) KNOWN.set(ir, known);
  if (ctx.input !== undefined) noteHeld(ir, (name) => ctx.heldNames.get(name));
}

/** Refuses a callee, or a function handed to the standard library, that is not known. */
function assertKnownFunction(ir: IRExpr, what: string, given: number): void {
  const refusal = refusalToCall(KNOWN.get(ir), what, given);
  if (refusal !== null) throw new Error(refusal);
}

function assertGiven(callee: Known | undefined, args: IRExpr[]): void {
  const refusal = refusalToGive(callee, args.map((arg) => KNOWN.get(arg)));
  if (refusal !== null) throw new Error(refusal);
}

/** Closes what `openBinding` opened, innermost first. */
function closeBindings(opened: Array<[string, string]>, ctx: TransformContext): void {
  for (let i = opened.length - 1; i >= 0; i--) {
    const [name, emitted] = opened[i];
    ctx.renames.get(name)?.pop();
    ctx.inScope.delete(emitted);
    ctx.knownNames.delete(emitted);
    ctx.heldNames.delete(emitted);
  }
}

/**
 * The checker's type for a node, when it has one and the transform does not.
 *
 * `fallback` is what the transform worked out on its own; a concrete answer
 * there always wins, so the annotation can only ever replace an `any`.
 */
function checkedType(expr: Expr, ctx: TransformContext, fallback: EloType): EloType {
  if (fallback.kind !== 'any') return fallback;
  return ctx.types?.get(expr) ?? fallback;
}

/**
 * Internal transform function that tracks depth.
 *
 * Every refusal below here is told which node it happened on, at this one
 * point rather than at each of the throw sites: the transform is a recursion,
 * so the node in hand is always the piece of source the refusal is about, and
 * a refusal added later is positioned by the same construction. `locate`
 * keeps the innermost position, which is the most specific one.
 */
function transformWithDepth(
  expr: Expr,
  env: TypeEnv,
  defining: DefiningSet,
  depth: number,
  ctx: TransformContext
): IRExpr {
  try {
    ctx.work.visit(expr);
    const ir = transformNode(expr, env, defining, depth, ctx);
    noteKnown(ir, ctx);
    // The position travels with the node, so a refusal raised later — while
    // emitting, where a target may have no implementation of a signature —
    // can say where in the source it is about.
    if (expr.loc) ir.loc = expr.loc;
    return ir;
  } catch (error) {
    throw locate(error, expr.loc);
  }
}

function transformNode(
  expr: Expr,
  env: TypeEnv,
  defining: DefiningSet,
  depth: number,
  ctx: TransformContext
): IRExpr {
  if (depth > ctx.maxDepth) {
    throw new Error(`Maximum transform depth exceeded (${ctx.maxDepth}): ${raise('maxDepth')}`);
  }
  const nextDepth = depth + 1;
  const recurse = (e: Expr, newEnv: TypeEnv = env, newDefining: DefiningSet = defining) =>
    transformWithDepth(e, newEnv, newDefining, nextDepth, ctx);

  switch (expr.type) {
    case 'literal':
      return transformLiteral(expr.value, expr.isFloat);

    case 'string':
      return irString(expr.value);

    case 'null':
      return irNull();

    case 'date':
      return irDate(expr.value);

    case 'datetime':
      assertNoTimezone(expr.value);
      return irDateTime(expr.value);

    case 'duration':
      return irDuration(expr.value);

    case 'variable':
      // Allow _ (input variable) and variables defined in scope
      // Reject undefined variables to prevent access to host globals (unless allowUndefinedVariables is set)
      if (!ctx.allowUndefinedVariables && expr.name !== '_' && !env.has(expr.name)) {
        throw new Error(`Undefined variable: '${expr.name}'`);
      }
      // A lambda parameter is registered as `any`, and so is a value bound to
      // a coercion through a declared type, so this is where the checker's
      // answer buys the most.
      return irVariable(emittedName(expr.name, ctx), checkedType(expr, ctx, env.get(expr.name) ?? Types.any));

    case 'binary':
      return transformBinaryOp(expr.operator, expr.left, expr.right, env, defining, nextDepth, ctx);

    case 'unary':
      return transformUnaryOp(expr.operator, expr.operand, env, defining, nextDepth, ctx);

    case 'temporal_keyword':
      return transformTemporalKeyword(expr.keyword);

    case 'function_call':
      return transformFunctionCall(expr.name, expr.args, env, defining, nextDepth, ctx);

    case 'member_access': {
      const objectIR = recurse(expr.object);
      const objectType = inferType(objectIR);

      if (FORBIDDEN_MEMBERS.has(expr.property)) {
        throw new Error(
          `Member access '.${expr.property}' is forbidden: this name would ` +
          `expose the host runtime and is not a valid Elo property.`
        );
      }

      // Only allow member access on data types (any, object, array)
      // This prevents exposing runtime internals like Luxon DateTime/Duration methods
      const allowedTypes: TypeKind[] = ['any', 'object', 'array'];
      if (!allowedTypes.includes(objectType.kind)) {
        throw new Error(
          `Member access '.${expr.property}' is not allowed on ${objectType.kind} type. ` +
          `Use stdlib functions instead (e.g., 'start(interval)' not 'interval.start').`
        );
      }

      // What the read produces comes from the object's own shape where it has
      // one — an object written in place, or a value coerced through a
      // declared type. The checker's annotation is consulted only where that
      // leaves `any`, as everywhere else.
      return irMemberAccess(
        objectIR,
        expr.property,
        checkedType(expr, ctx, propertyType(objectType, expr.property))
      );
    }

    case 'let':
      return transformLet(expr.bindings, expr.body, env, defining, nextDepth, ctx);

    case 'if':
      return irIf(
        recurse(expr.condition),
        recurse(expr.then),
        recurse(expr.else)
      );

    case 'lambda':
      return transformLambda(expr.params, expr.body, env, defining, nextDepth, ctx, ctx.givenTo.get(expr));

    case 'object':
      distinctKeys(expr.properties.map((prop) => prop.key));
      return irObject(
        expr.properties.map((prop) => ({
          key: prop.key,
          value: recurse(prop.value),
        }))
      );

    case 'array': {
      const elements = expr.elements.map((el) => recurse(el));
      return irArray(elements, commonElementType(elements));
    }

    case 'alternative':
      return transformAlternative(expr.alternatives, env, defining, nextDepth, ctx);

    case 'apply': {
      const fnIR = recurse(expr.fn);
      const argsIR = expr.args.map((arg) => recurse(arg));
      const argTypes = dispatchTypes(argsIR, ctx);

      // The callee is a function the program wrote, whatever form reaches
      // it: see `Known`. A parameter applied to itself — (x)(x) — is the
      // shortest of the refused forms, a field of one — x.f(x) — the next.
      assertKnownFunction(fnIR, fnIR.type === 'variable' ? `'${fnIR.name}'` : 'This value', argsIR.length);
      assertGiven(KNOWN.get(fnIR), argsIR);

      // Reject method-call syntax on member access unless it's a function stored in data
      // This prevents calling runtime methods like DateTime.diff() or String.toUpperCase()
      if (fnIR.type === 'member_access') {
        const objectType = inferType(fnIR.object);
        const allowedTypes: TypeKind[] = ['any', 'object', 'array'];
        if (!allowedTypes.includes(objectType.kind)) {
          throw new Error(
            `Method call '.${fnIR.property}(...)' is not allowed on ${objectType.kind} type. ` +
            `Use stdlib functions instead.`
          );
        }
      }

      return irApply(fnIR, argsIR, argTypes, Types.any);
    }

    case 'datapath':
      for (const seg of expr.segments) {
        if (typeof seg === 'string' && FORBIDDEN_MEMBERS.has(seg)) {
          throw new Error(
            `Datapath segment '.${seg}' is forbidden: this name would ` +
            `expose the host runtime and is not a valid Elo property.`
          );
        }
      }
      return irDataPath(expr.segments);

    case 'typedef': {
      // Transform the type definitions, each in scope for the ones after it,
      // as the names were when one definition was one nested node
      const newEnv = new Scope(env);
      const opened: Array<[string, string]> = [];
      const definitions = expr.definitions.map((definition) => {
        const emitted = typeDefName(definition.name, newEnv, ctx);
        // Taken from here on, as a let binding's name is, so that nothing
        // inside the type expression reuses it
        ctx.inScope.set(emitted, definition.name);
        // The type expression is walked before the name it defines comes into
        // scope, so `let T = Int in let T = [T] in …` builds on the outer T.
        const irTypeExpr = transformTypeExprWithContext(definition.typeExpr, newEnv, defining, nextDepth, ctx);
        // The shape is what the author wrote, and the walk above has it in
        // hand. Recording it is what makes `_ |> T` more than `any`, and
        // every read off it more than `any` in turn.
        // A value is checked against each member of a union in turn, and against
        // a name by checking what it names: what a value costs to check is the
        // type written out, which doubles per definition that names the one
        // before it twice. Sized here, where one name is to blame.
        const size = typeSize(irTypeExpr, ctx.typeSizes);
        if (size > ctx.limits.maxTypeSize) {
          throw new Error(
            `The type '${definition.name}' is more than ${ctx.limits.maxTypeSize} types once the ` +
            `types it names are written out in it. This is ${raise('maxTypeSize')}.`
          );
        }
        ctx.typeSizes.set(emitted, size);
        const shape = typeExprType(irTypeExpr, (name) => ctx.typeShapes.get(name));
        ctx.typeShapes.set(emitted, shape);
        // The type name is a parser function returning that shape.
        newEnv.set(definition.name, fnOf(shape));
        openBinding(definition.name, emitted, ctx);
        ctx.knownNames.set(emitted, knownFunction(1, undefined));
        opened.push([definition.name, emitted]);
        return { name: emitted, typeExpr: irTypeExpr };
      });
      const bodyIR = transformWithDepth(expr.body, newEnv, defining, nextDepth, ctx);
      closeBindings(opened, ctx);
      // The type of a trusted input is known, and nothing is read by it.
      if (ctx.input?.trusted && expr.definitions[0].name === ctx.input.typeName) return bodyIR;
      return irTypeDef(definitions, bodyIR);
    }

    case 'guard': {
      // Transform guard expression. guardType is an enum the parser only ever
      // sets to 'guard' or 'check'; an AST-API caller could set anything, and
      // the Ruby emitter interpolates it into a string literal, so validate it
      // here — the one choke point that covers every target.
      if (expr.guardType !== 'guard' && expr.guardType !== 'check') {
        throw new Error(
          `Invalid guard type: expected 'guard' or 'check', got ${JSON.stringify(expr.guardType)}`
        );
      }
      const constraintsIR = expr.constraints.map(c => ({
        label: c.label,
        condition: recurse(c.condition)
      }));
      const bodyIR = recurse(expr.body);
      return irGuard(constraintsIR, bodyIR, expr.guardType);
    }
  }
}

/**
 * Built-in type selectors that can be used in type expressions
 */
export const BUILTIN_TYPE_SELECTORS = new Set([
  'Any',
  'Null',
  'String',
  'Int',
  'Float',
  'Bool',
  'Boolean',
  'Date',
  'Datetime',
  'Duration',
  'Data',
]);

/**
 * Transform an AST type expression to IR type expression
 */
function transformTypeExprWithContext(
  typeExpr: TypeExpr,
  env: TypeEnv,
  defining: DefiningSet,
  depth: number,
  ctx: TransformContext
): IRTypeExpr {
  // Type expressions recurse in parallel to value expressions (nested arrays,
  // schemas, unions). Count each level against the same guard so deeply nested
  // types raise a typed error rather than overflowing the host call stack.
  if (depth > ctx.maxDepth) {
    throw new Error(`Maximum transform depth exceeded (${ctx.maxDepth}): ${raise('maxDepth')}`);
  }
  const nextDepth = depth + 1;
  switch (typeExpr.kind) {
    case 'type_ref': {
      const name = typeExpr.name;
      // Validate that the type reference is either a built-in type or a user-defined type in scope
      if (!BUILTIN_TYPE_SELECTORS.has(name)) {
        // Check if it's a user-defined type (uppercase identifier in environment as function type)
        const envType = env.get(name);
        if (!envType || envType.kind !== 'fn') {
          throw new Error(`Unknown type selector: '${name}'`);
        }
        // A user type is a binding, so it answers to the name it was emitted
        // under; a built-in selector is not and keeps its own.
        return irTypeRef(emittedName(name, ctx));
      }
      return irTypeRef(name);
    }

    case 'type_schema': {
      distinctKeys(typeExpr.properties.map((prop) => prop.key));
      const props = typeExpr.properties.map(prop => ({
        key: prop.key,
        typeExpr: transformTypeExprWithContext(prop.typeExpr, env, defining, nextDepth, ctx),
        optional: prop.optional,
      }));
      // Transform extras if it's a TypeExpr, otherwise pass through as-is
      let extras: 'closed' | 'ignored' | IRTypeExpr | undefined;
      if (typeExpr.extras === 'closed' || typeExpr.extras === 'ignored' || typeExpr.extras === undefined) {
        extras = typeExpr.extras;
      } else {
        extras = transformTypeExprWithContext(typeExpr.extras, env, defining, nextDepth, ctx);
      }
      return irTypeSchema(props, extras);
    }

    case 'subtype_constraint': {
      // Transform the base type
      const baseTypeIR = transformTypeExprWithContext(typeExpr.baseType, env, defining, nextDepth, ctx);
      // Transform each constraint with the variable in scope. The variable is
      // a local, not a parameter: Ruby assigns it inside the parser lambda,
      // which captures the enclosing locals, so `let i = 100 in let T = Int(i
      // | i > 0) in …` would leave `i` holding the value the type checked.
      const constraintEnv = new Scope(env);
      const emitted = localName(typeExpr.variable, constraintEnv, ctx);
      constraintEnv.set(typeExpr.variable, Types.any);
      openBinding(typeExpr.variable, emitted, ctx);
      const constraintsIR = typeExpr.constraints.map(c => ({
        label: c.label,
        condition: transformWithDepth(c.condition, constraintEnv, defining, nextDepth, ctx)
      }));
      closeBindings([[typeExpr.variable, emitted]], ctx);
      return irSubtypeConstraint(baseTypeIR, emitted, constraintsIR);
    }

    case 'array_type':
      return irArrayType(
        transformTypeExprWithContext(typeExpr.elementType, env, defining, nextDepth, ctx)
      );

    case 'union_type':
      return irUnionType(
        typeExpr.types.map(t => transformTypeExprWithContext(t, env, defining, nextDepth, ctx))
      );
  }
}

/**
 * Transform a literal value (number or boolean)
 */
function transformLiteral(value: number | boolean, isFloat = false): IRExpr {
  if (typeof value === 'boolean') {
    return irBool(value);
  }
  // Distinguish int from float. `Number.isInteger(1.0)` is true, so a literal
  // written `1.0` only stays a float thanks to the marker set by the parser.
  if (Number.isInteger(value) && !isFloat) {
    return irInt(value);
  }
  return irFloat(value);
}

/**
 * Transform a binary operator into a typed function call
 */
function transformBinaryOp(
  operator: string,
  left: Expr,
  right: Expr,
  env: TypeEnv,
  defining: DefiningSet,
  depth: number,
  ctx: TransformContext
): IRExpr {
  const leftIR = transformWithDepth(left, env, defining, depth, ctx);
  const rightIR = transformWithDepth(right, env, defining, depth, ctx);
  const leftType = inferType(leftIR);
  const rightType = inferType(rightIR);

  const fn = opNameMap[operator];
  if (!fn) {
    throw new Error(`Unknown binary operator: ${operator}`);
  }

  // Multiplication is numeric (plus the documented String * Number repeat). An
  // array operand is a type error: it is meaningless on SQL, coerces to NaN on
  // JavaScript, and on Ruby/Python repeats the array — an unbounded allocation
  // (`[1] * 1000000000` exhausts host memory). Reject it statically so the DoS
  // cannot be written in Elo source.
  if (fn === 'mul' && (leftType.kind === 'array' || rightType.kind === 'array')) {
    throw new Error(
      `Array multiplication is not supported: '*' requires numeric operands ` +
      `(or String * Number). Repeating an array is not a valid Elo operation.`
    );
  }

  const resultType = eloTypeDefs.lookup(fn, [leftType, rightType]);

  // The static checks above — the array-multiplication refusal, the result
  // type — keep the real types: `forceDynamic` is about which implementation
  // answers the call, never about what Elo will accept. Refusing `[1] * n`
  // statically is a security guard, and it stays on.
  return irCall(fn, [leftIR, rightIR], dispatchTypes([leftIR, rightIR], ctx), resultType);
}

/**
 * Transform a unary operator into a typed function call
 */
function transformUnaryOp(
  operator: string,
  operand: Expr,
  env: TypeEnv,
  defining: DefiningSet,
  depth: number,
  ctx: TransformContext
): IRExpr {
  const operandIR = transformWithDepth(operand, env, defining, depth, ctx);
  const operandType = inferType(operandIR);

  const fn = unaryOpNameMap[operator];
  if (!fn) {
    throw new Error(`Unknown unary operator: ${operator}`);
  }
  const resultType = eloTypeDefs.lookup(fn, [operandType]);

  return irCall(fn, [operandIR], dispatchTypes([operandIR], ctx), resultType);
}

/**
 * Transform a temporal keyword into a function call
 */
function transformTemporalKeyword(keyword: string): IRExpr {
  const today = () => irCall('today', [], [], Types.date);
  const now = () => irCall('now', [], [], Types.datetime);

  switch (keyword) {
    case 'TODAY':
      return today();

    case 'NOW':
      return now();

    case 'TOMORROW':
      return irCall('add', [today(), irDuration('P1D')], [Types.date, Types.duration], Types.date);

    case 'YESTERDAY':
      return irCall('sub', [today(), irDuration('P1D')], [Types.date, Types.duration], Types.date);

    case 'SOD':
      return irCall('start_of_day', [now()], [Types.datetime], Types.datetime);

    case 'EOD':
      return irCall('end_of_day', [now()], [Types.datetime], Types.datetime);

    case 'SOW':
      return irCall('start_of_week', [now()], [Types.datetime], Types.datetime);

    case 'EOW':
      return irCall('end_of_week', [now()], [Types.datetime], Types.datetime);

    case 'SOM':
      return irCall('start_of_month', [now()], [Types.datetime], Types.datetime);

    case 'EOM':
      return irCall('end_of_month', [now()], [Types.datetime], Types.datetime);

    case 'SOQ':
      return irCall('start_of_quarter', [now()], [Types.datetime], Types.datetime);

    case 'EOQ':
      return irCall('end_of_quarter', [now()], [Types.datetime], Types.datetime);

    case 'SOY':
      return irCall('start_of_year', [now()], [Types.datetime], Types.datetime);

    case 'EOY':
      return irCall('end_of_year', [now()], [Types.datetime], Types.datetime);

    case 'BOT':
      return irCall('bot', [], [], Types.datetime);

    case 'EOT':
      return irCall('eot', [], [], Types.datetime);

    default:
      throw new Error(`Unknown temporal keyword: ${keyword}`);
  }
}

/**
 * Transform a function call
 *
 * If the function name is a variable in the environment (i.e., a lambda),
 * we emit an 'apply' node. Otherwise, we emit a 'call' to the stdlib.
 */
function transformFunctionCall(
  name: string,
  args: Expr[],
  env: TypeEnv,
  defining: DefiningSet,
  depth: number,
  ctx: TransformContext
): IRExpr {
  // Check for recursive call. The name is resolved first: a lambda bound to a
  // name that shadows another lambda calls the one it shadows, not itself.
  if (defining.has(emittedName(name, ctx))) {
    throw new Error(`Recursive function calls are not allowed: '${name}' cannot call itself`);
  }

  // Validate fetch() key: reject literal segments that name a host meta-property.
  // Runtime helpers do dynamic current[seg] access; a forbidden name would
  // leak constructor/prototype/__proto__ references bypassing the transform-time
  // member-access denylist.
  if (name === 'fetch' && args.length >= 2) {
    const key = args[1];
    if (key.type === 'string' && FORBIDDEN_MEMBERS.has(key.value)) {
      throw new Error(
        `fetch() key '${key.value}' is forbidden: this name would ` +
        `expose the host runtime and is not a valid Elo property.`
      );
    }
  }

  // Validate extract() template at compile time
  if (name === 'extract') {
    if (args.length !== 2) {
      throw new Error(`extract() requires exactly 2 arguments (text, template), got ${args.length}`);
    }
    if (args[1].type !== 'string') {
      throw new Error(`extract() template (2nd argument) must be a string literal`);
    }
    // Validate the template parses correctly (throws on errors)
    parseExtractTemplate(args[1].value);
  }

  const argsIR: IRExpr[] = [];
  for (const arg of args) {
    const given = arg.type === 'lambda' && argsIR.length > 0 ? givenElements(name, argsIR) : undefined;
    if (given !== undefined) ctx.givenTo.set(arg, given);
    argsIR.push(transformWithDepth(arg, env, defining, depth, ctx));
    if (given !== undefined) ctx.givenTo.delete(arg);
  }
  const argTypes = dispatchTypes(argsIR, ctx);

  // Check if the name is a variable holding a lambda
  const varType = env.get(name);
  const emitted = emittedName(name, ctx);
  if (varType) {
    const known = ctx.knownNames.get(emitted);
    if (isKnownFunction(known) || (known?.param?.open && !isStandardFunction(name))) {
      const refusal = refusalToCall(known, `'${name}'`, argsIR.length);
      if (refusal !== null) throw new Error(refusal);
      assertGiven(known, argsIR);
      // Lambda application: emit irApply. A type selector knows what it
      // produces — `_ |> Order` is an Order — and a let-bound lambda does not,
      // so `result` is absent there and the answer stays `any`.
      if (ctx.input?.trusted && name === ctx.input.typeName) return trustedInput(argsIR[0], varType, ctx);
      const fnVar = irVariable(emitted, varType);
      KNOWN.set(fnVar, known);
      const applied = irApply(fnVar, argsIR, argTypes, (varType.kind === 'fn' && varType.result) || Types.any);
      return applied;
    }
    // A name in scope that is not a function the program wrote. It is only a
    // call if the standard library has a function of that name.
    if (!isStandardFunction(name)) {
      throw new Error(unknownFunction(`'${name}'`));
    }
  }

  for (const index of calledOperands(name, argsIR.length)) {
    if (isSortPath(name, argsIR[index])) continue;
    assertKnownFunction(argsIR[index], `Operand ${index + 1} of ${name}()`, GIVEN[name]);
    const refusal = refusalToHand(KNOWN.get(argsIR[index]));
    if (refusal !== null) throw new Error(refusal);
  }

  // stdlib function call
  const resultType = (ctx.forceDynamic ? undefined : sameElements(name, argsIR)) ?? eloTypeDefs.lookup(name, argTypes);
  return irCall(name, argsIR, argTypes, resultType);
}

/** The input itself, taken to be of the type it is declared of: `--trust-input`. */
function trustedInput(input: IRExpr, type: EloType, ctx: TransformContext): IRExpr {
  if (input.type !== 'variable') throw new Error('Only the input is read by the type it is declared of');
  const shape = type.result ?? Types.any;
  ctx.heldNames.set(input.name, shape);
  return irVariable(input.name, shape);
}

/**
 * Transform a let expression
 */
function transformLet(
  bindings: Array<{ name: string; value: Expr }>,
  body: Expr,
  env: TypeEnv,
  defining: DefiningSet,
  depth: number,
  ctx: TransformContext
): IRExpr {
  // Build a new environment with the bindings
  const newEnv = new Scope(env);
  const opened: Array<[string, string]> = [];
  const irBindings = bindings.map((binding) => {
    // What the binding is emitted as is settled before its value is walked,
    // so that the value can be told from the binding it is bound to — but the
    // binding only comes into scope after it, so `let x = 1 in let x = x + 1
    // in x` reads the outer `x` in the value, as the language means it.
    const emitted = localName(binding.name, newEnv, ctx);
    // The name is taken from here on, even though the binding is not visible
    // yet: a binding *inside* the value must not reuse it, or it would
    // overwrite this one — Ruby and Python have no scope of their own for it.
    ctx.inScope.set(emitted, binding.name);
    // If the value is a lambda, add the binding name to the defining set
    // to detect recursive calls within the lambda body
    const isLambda = binding.value.type === 'lambda';
    const newDefining = isLambda ? new NameScope(defining, [emitted]) : defining;

    const valueIR = transformWithDepth(binding.value, newEnv, newDefining, depth, ctx);
    const valueType = inferType(valueIR);
    newEnv.set(binding.name, valueType);
    openBinding(binding.name, emitted, ctx);
    const known = KNOWN.get(valueIR);
    if (known !== undefined) ctx.knownNames.set(emitted, known);
    if (isHeld(valueIR)) ctx.heldNames.set(emitted, valueType);
    opened.push([binding.name, emitted]);
    return { name: emitted, value: valueIR };
  });

  const bodyIR = transformWithDepth(body, newEnv, defining, depth, ctx);
  closeBindings(opened, ctx);
  return irLet(irBindings, bodyIR);
}

/**
 * Transform a lambda expression
 */
function transformLambda(
  params: string[],
  body: Expr,
  env: TypeEnv,
  defining: DefiningSet,
  depth: number,
  ctx: TransformContext,
  given?: { index: number; type: EloType }
): IRExpr {
  // A parameter is of a type nothing says ('any'), but the one a function of
  // the library gives the elements of a list it is held to the type of.
  const newEnv = new Scope(env);
  const opened: Array<[string, string]> = [];
  const shadowed: Array<[string, Known]> = [];
  const received: Param[] = [];
  const heldShadowed: Array<[string, EloType]> = [];
  const irParams = params.map((name, index) => {
    const emitted = paramName(name, newEnv, ctx);
    const type = given !== undefined && given.index === index ? given.type : Types.any;
    newEnv.set(name, type);
    openBinding(name, emitted, ctx);
    opened.push([name, emitted]);
    // A parameter may be emitted under the name of a binding around it, and
    // what it holds is not what that binding held.
    const hidden = ctx.knownNames.get(emitted);
    if (hidden !== undefined) {
      shadowed.push([emitted, hidden]);
    }
    const param: Param = { open: true };
    received.push(param);
    ctx.knownNames.set(emitted, knownParam(param));
    const heldOuter = ctx.heldNames.get(emitted);
    if (heldOuter !== undefined) heldShadowed.push([emitted, heldOuter]);
    if (type !== Types.any) ctx.heldNames.set(emitted, type);
    else ctx.heldNames.delete(emitted);
    return { name: emitted, inferredType: type };
  });

  const bodyIR = transformWithDepth(body, newEnv, defining, depth, ctx);
  closeBindings(opened, ctx);
  for (const [emitted, hidden] of shadowed) ctx.knownNames.set(emitted, hidden);
  for (const [emitted, type] of heldShadowed) ctx.heldNames.set(emitted, type);
  const resultType = inferType(bodyIR);
  const lambda = irLambda(irParams, bodyIR, resultType);
  noteNeeds(lambda, closeParams(received));
  return lambda;
}

/**
 * Transform an alternative expression: a | b | c
 *
 * The result type is the alternatives' one where they agree, and `any`
 * otherwise. A null alternative does not count: it is skipped at run time.
 */
function transformAlternative(
  alternatives: Expr[],
  env: TypeEnv,
  defining: DefiningSet,
  depth: number,
  ctx: TransformContext
): IRExpr {
  const irAlts = alternatives.map((alt) =>
    transformWithDepth(alt, env, defining, depth, ctx)
  );

  // The result is any of the alternatives that can be there. A `null` never is,
  // unless they all are.
  const types = irAlts.map(inferType).filter((type) => type.kind !== 'null');
  const resultType = types.length === 0 ? Types.null : branchType(types);

  return irAlternative(irAlts, resultType);
}

/**
 * Map operator symbols to function name prefixes
 */
const opNameMap: Record<string, string> = {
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

const unaryOpNameMap: Record<string, string> = {
  '-': 'neg',
  '+': 'pos',
  '!': 'not',
};

/**
 * How many types `typeExpr` is once the names in it are written out, given
 * the sizes of the types defined before it. One step per type written in the
 * program: a name costs what was counted for it, and is not walked again.
 */
function typeSize(typeExpr: IRTypeExpr, sizes: Map<string, number>): number {
  switch (typeExpr.kind) {
    case 'type_ref':
      return sizes.get(typeExpr.name) ?? 1;
    case 'array_type':
      return 1 + typeSize(typeExpr.elementType, sizes);
    case 'union_type':
      return typeExpr.types.reduce((size, type) => size + typeSize(type, sizes), 1);
    case 'subtype_constraint':
      return 1 + typeSize(typeExpr.baseType, sizes);
    case 'type_schema': {
      let size = 1;
      for (const property of typeExpr.properties) size += typeSize(property.typeExpr, sizes);
      if (typeExpr.extras !== undefined && typeof typeExpr.extras === 'object') size += typeSize(typeExpr.extras, sizes);
      return size;
    }
  }
}
