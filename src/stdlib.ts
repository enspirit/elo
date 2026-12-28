/**
 * Standard Library for Elo
 *
 * Provides a type-based dispatch system for function implementations.
 * Each target compiler (JS, Ruby, SQL) defines its own implementations
 * that are looked up by function name and argument types.
 */

import { EloType, Types, typeName, typeEquals } from './types';
import { IRExpr, inferType } from './ir';

/**
 * A function signature: name + argument types
 */
export interface FunctionSignature {
  name: string;
  argTypes: EloType[];
}

/**
 * The widest signature any binding may register. Generalization enumerates the
 * 2^N subsets of a call's concrete argument types, so lookup is bounded by this
 * cap rather than by whatever a caller writes. Registration enforces it, so a
 * wider signature cannot exist to be missed.
 */
export const MAX_SIGNATURE_ARITY = 8;

/** Refuse, at registration, a signature wider than the lookup will consider. */
export function assertSignatureArity(name: string, argTypes: EloType[]): void {
  if (argTypes.length > MAX_SIGNATURE_ARITY) {
    throw new Error(`Signature ${name} has ${argTypes.length} arguments; the maximum is ${MAX_SIGNATURE_ARITY}`);
  }
}

/**
 * Create a signature key for lookup
 * e.g., "add:int,int" or "neg:float"
 */
export function signatureKey(name: string, argTypes: EloType[]): string {
  const typeNames = argTypes.map(typeName).join(',');
  return typeNames ? `${name}:${typeNames}` : name;
}

/**
 * Format a function signature for user-friendly error messages
 * e.g., "foo(Int, String)" or "upper(Any)"
 */
export function formatSignature(name: string, argTypes: EloType[]): string {
  const typeNames = argTypes.map(t => typeName(t).charAt(0).toUpperCase() + typeName(t).slice(1)).join(', ');
  return `${name}(${typeNames})`;
}

/**
 * Generate all generalizations of argument types by progressively replacing
 * concrete types with 'any'. Returns type arrays in order from most specific
 * to most general.
 *
 * For [int, float]: returns [int,float], [any,float], [int,any], [any,any]
 * Types that are already 'any' don't generate additional combinations.
 */
export function typeGeneralizations(argTypes: EloType[]): EloType[][] {
  if (argTypes.length === 0) return [[]];
  // Past the widest registered arity no signature can match, and the subsets
  // below are 2^N: refuse to enumerate them rather than run for minutes (GHSA-g6vp).
  if (argTypes.length > MAX_SIGNATURE_ARITY) return [];

  // Find indices of non-any types
  const concreteIndices: number[] = [];
  for (let i = 0; i < argTypes.length; i++) {
    if (!typeEquals(argTypes[i], Types.any)) {
      concreteIndices.push(i);
    }
  }

  // Generate all subsets of concrete indices to replace with 'any'
  // Start with empty subset (most specific) to full subset (most general)
  const result: EloType[][] = [];
  const numSubsets = 1 << concreteIndices.length;

  for (let mask = 0; mask < numSubsets; mask++) {
    const generalized = [...argTypes];
    for (let i = 0; i < concreteIndices.length; i++) {
      if (mask & (1 << i)) {
        generalized[concreteIndices[i]] = Types.any;
      }
    }
    result.push(generalized);
  }

  return result;
}

/**
 * Context passed to emitters for recursive emission
 */
export interface EmitContext<T> {
  emit: (ir: IRExpr) => T;
  /**
   * `emit`, reusing the text of a node already emitted in this compile under the
   * same scope and helper set. For a node a target asks for at each level of a
   * chain, so the work does not multiply per level. Only the emitter that walks
   * the tree supplies it; a mock or a caller that does not may leave it out.
   */
  emitOnce?: (ir: IRExpr) => T;
  emitWithParens: (ir: IRExpr, parentOp: string, side: 'left' | 'right') => T;
  /**
   * Track a required helper function (e.g., 'kAdd', 'kSub').
   *
   * Required, because an emitter that names a helper needs that helper: there
   * is no caller that wants the name dropped and the call emitted anyway. A
   * target with no helpers to collect passes a sink — SQL does, since its
   * prelude is installed in the database rather than emitted.
   */
  requireHelper: (name: string) => void;
}

/** The `requireHelper` of a target that has no helpers to collect. */
export const NO_HELPERS: (name: string) => void = () => {};

/**
 * A function implementation that emits code for a specific signature
 */
export type FunctionEmitter<T> = (args: IRExpr[], ctx: EmitContext<T>) => T;

/**
 * A library of function implementations for a target language
 */
export class StdLib<T> {
  private implementations: Map<string, FunctionEmitter<T>> = new Map();
  private fallback: ((name: string, args: IRExpr[], argTypes: EloType[], ctx: EmitContext<T>) => T) | null = null;

  /**
   * Register an implementation for a specific signature
   */
  register(name: string, argTypes: EloType[], emitter: FunctionEmitter<T>): this {
    assertSignatureArity(name, argTypes);
    const key = signatureKey(name, argTypes);
    this.implementations.set(key, emitter);
    return this;
  }

  /**
   * Register a fallback for unmatched signatures
   */
  registerFallback(handler: (name: string, args: IRExpr[], argTypes: EloType[], ctx: EmitContext<T>) => T): this {
    this.fallback = handler;
    return this;
  }

  /**
   * Look up an implementation by signature.
   * Tries progressively more general type signatures before giving up.
   * For example, for add(int, float), tries:
   *   add(int, float) -> add(any, float) -> add(int, any) -> add(any, any)
   *
   * If any argument type is 'any' and no match is found through generalization,
   * falls back to finding any implementation with matching name and arity.
   * This allows functions like abs(any) to find abs(int) or abs(float).
   */
  lookup(name: string, argTypes: EloType[]): FunctionEmitter<T> | undefined {
    // First try typeGeneralizations (concrete → any)
    for (const generalized of typeGeneralizations(argTypes)) {
      const key = signatureKey(name, generalized);
      const impl = this.implementations.get(key);
      if (impl) return impl;
    }

    // If any argument type is 'any', try to find any implementation with matching arity
    // This is the "type specialization" fallback for dynamically-typed contexts
    if (argTypes.some(t => typeEquals(t, Types.any))) {
      const arity = argTypes.length;
      for (const [key, impl] of this.implementations) {
        // Check if key matches: "name:type1,type2,..." or just "name" for nullary
        const colonIdx = key.indexOf(':');
        const keyName = colonIdx === -1 ? key : key.substring(0, colonIdx);
        if (keyName !== name) continue;

        // Check arity matches
        const keyArity = colonIdx === -1 ? 0 : key.substring(colonIdx + 1).split(',').length;
        if (keyArity === arity) {
          return impl;
        }
      }
    }

    return undefined;
  }

  /**
   * Emit code for a function call
   */
  emit(name: string, args: IRExpr[], argTypes: EloType[], ctx: EmitContext<T>): T {
    const impl = this.lookup(name, argTypes);
    if (impl) {
      return impl(args, ctx);
    }
    if (this.fallback) {
      return this.fallback(name, args, argTypes, ctx);
    }
    // A name that exists under other signatures is a different mistake from a
    // name that does not exist at all, and the author fixes it differently.
    const known = this.signaturesOf(name);
    if (known.length > 0) {
      throw new Error(
        `No signature of ${name} accepts ${formatSignature(name, argTypes)}. ` +
        `Known: ${known.join(', ')}`
      );
    }
    throw new Error(`Unknown function ${formatSignature(name, argTypes)}`);
  }

  /**
   * Every registered signature key, e.g. 'add:int,int'. Used by the registry
   * consistency test to compare a target's bindings against `typedefs.ts`.
   */
  signatureKeys(): string[] {
    return [...this.implementations.keys()];
  }

  /**
   * The signature key an implementation was registered under.
   *
   * The inverse of `lookup`, and the other half of what the dispatch-coverage
   * test needs: `lookup` generalizes, so the key a call *asks* for is often
   * not the key that answers it, and only the answering one says which
   * emitter actually ran. Introspection only — nothing in the compiler calls
   * this.
   */
  keyOf(impl: FunctionEmitter<T>): string | undefined {
    for (const [key, candidate] of this.implementations) {
      if (candidate === impl) return key;
    }
    return undefined;
  }

  /**
   * Every registered signature of a function name, formatted for an error
   * message, most specific first and without duplicates.
   */
  signaturesOf(name: string): string[] {
    const seen = new Set<string>();
    for (const key of this.implementations.keys()) {
      const colonIdx = key.indexOf(':');
      if ((colonIdx === -1 ? key : key.substring(0, colonIdx)) !== name) continue;
      const types = colonIdx === -1 ? '' : key.substring(colonIdx + 1).split(',')
        .map(t => t.charAt(0).toUpperCase() + t.slice(1)).join(', ');
      seen.add(`${name}(${types})`);
    }
    return [...seen];
  }
}

/**
 * Helper to create a binary operator emitter
 */
export function binaryOp<T>(
  op: string,
  format: (left: T, right: T) => T
): FunctionEmitter<T> {
  return (args, ctx) => {
    const left = ctx.emitWithParens(args[0], op, 'left');
    const right = ctx.emitWithParens(args[1], op, 'right');
    return format(left, right);
  };
}

/**
 * Helper to create a simple binary operator that just joins with the operator
 */
export function simpleBinaryOp(op: string): FunctionEmitter<string> {
  return binaryOp(op, (left, right) => `${left} ${op} ${right}`);
}

/**
 * Helper to create a unary operator emitter
 */
export function unaryOp<T>(
  format: (operand: T, needsParens: boolean) => T,
  needsParensCheck: (arg: IRExpr) => boolean
): FunctionEmitter<T> {
  return (args, ctx) => {
    const operand = ctx.emit(args[0]);
    const needsParens = needsParensCheck(args[0]);
    return format(operand, needsParens);
  };
}

/**
 * Helper for method call style: arg0.method(arg1)
 */
export function methodCall(method: string): FunctionEmitter<string> {
  return (args, ctx) => {
    const obj = ctx.emit(args[0]);
    const arg = ctx.emit(args[1]);
    return `${obj}.${method}(${arg})`;
  };
}

/**
 * Helper for nullary function (no args)
 */
export function nullary<T>(value: T): FunctionEmitter<T> {
  return () => value;
}

/**
 * Helper for unary method call: arg0.method()
 */
export function unaryMethod(method: string): FunctionEmitter<string> {
  return (args, ctx) => `${ctx.emit(args[0])}.${method}`;
}

/**
 * Check if an IR expression must be grouped before a postfix method call or a
 * conversion. A unary operator counts: `-x.abs` is `-(x.abs)` in Ruby, and
 * `-x.abs()` is `-(x.abs())` in Python.
 */
export function needsGrouping(ir: IRExpr): boolean {
  if (ir.type !== 'call') return false;
  const groupedOps = ['add', 'sub', 'mul', 'div', 'mod', 'pow', 'lt', 'gt', 'lte', 'gte', 'eq', 'neq', 'and', 'or', 'neg', 'pos', 'not'];
  return groupedOps.includes(ir.fn);
}

/**
 * Helper for Ruby-style postfix method call that wraps binary expressions in parens.
 * Use for: arg0.method() where Ruby's precedence requires parens around binary ops.
 */
/**
 * Helper for a conversion that is a no-op in the target language.
 *
 * Returning the operand untouched loses its grouping: the parent sees a call
 * node, decides it needs no parentheses, and re-associates the bare operand.
 * `Float(a - b) / c` would emit as `a - b / c`.
 */
export function identity(): FunctionEmitter<string> {
  return (args, ctx) => {
    const emitted = ctx.emit(args[0]);
    return needsGrouping(args[0]) ? `(${emitted})` : emitted;
  };
}

export function rubyMethod(method: string): FunctionEmitter<string> {
  return (args, ctx) => {
    const emitted = ctx.emit(args[0]);
    const needsParens = needsGrouping(args[0]);
    return needsParens ? `(${emitted}).${method}` : `${emitted}.${method}`;
  };
}

/**
 * Helper for function call style: fn(arg0, arg1, ...)
 */
export function fnCall(fnName: string): FunctionEmitter<string> {
  return (args, ctx) => {
    const emittedArgs = args.map(a => ctx.emit(a)).join(', ');
    return `${fnName}(${emittedArgs})`;
  };
}

/**
 * A unary `-` or `+` in front of an operand.
 *
 * The operand is parenthesised when it is a binary operation, and also when it
 * starts with the same sign: `- -1` written as `--1` is a comment in SQL and a
 * decrement or a syntax error in JavaScript. The `needsParens` flag is the
 * target's own test for a binary operation.
 */
export function prefixSign(sign: '-' | '+', operand: string, needsParens: boolean): string {
  return needsParens || operand.startsWith(sign) ? `${sign}(${operand})` : `${sign}${operand}`;
}

/** Whether an operand is known to be a Date or a Datetime. */
export function isDateTimeKind(ir: IRExpr): boolean {
  const { kind } = inferType(ir);
  return kind === 'date' || kind === 'datetime';
}

/**
 * Helper for runtime helper function call (tracks the helper as required)
 * Used for dynamically-typed operations that need runtime support.
 */
export function helperCall(helperName: string): FunctionEmitter<string> {
  return (args, ctx) => {
    ctx.requireHelper(helperName);
    const emittedArgs = args.map(a => ctx.emit(a)).join(', ');
    return `${helperName}(${emittedArgs})`;
  };
}
