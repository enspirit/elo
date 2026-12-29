/**
 * AST validator: checks that a value is an Elo AST, as `src/ast.ts` declares it.
 *
 * The AST is treated as one large plain-data value. A valid value is built of
 * strings, finite numbers, booleans, plain objects (prototype
 * `Object.prototype` or `null`, own enumerable data properties only, no symbol
 * keys) and real arrays (prototype `Array.prototype`, no holes, no extra
 * properties). Every object is a node or a record of `src/ast.ts`, with
 * exactly the fields its interface declares (closed schemas): a missing
 * required field, an unknown field and a wrong leaf type are all refused.
 * An optional field set to `undefined` counts as absent.
 *
 * The walk never runs code from the value: properties are read through their
 * descriptors, so a getter is refused, not called. (A Proxy is not detectable
 * from JavaScript and its traps do run; the validator still only accepts what
 * the traps report as plain data.)
 *
 * The walk is iterative, over an explicit stack, and visits at most
 * `maxValues` values, so neither a deep nor a huge nor a cyclic value can
 * exhaust the call stack or run forever.
 *
 * This module depends on `src/ast.ts` for types only.
 */
import type { RecordName, RuntimeSpec } from './spec';
import { DEFAULT_LIMITS, raise } from '../limits';
import { EXPR_SCHEMAS, INVARIANTS, Invariant, RECORD_SCHEMAS, TYPE_EXPR_SCHEMAS } from './schema';

export type { AstKind, ExprKind, TypeExprKind } from './schema';

/**
 * Refuses, by throwing, a value that is not an Elo AST. Every entry point of
 * the compiler that reads an AST calls this before reading it (see
 * `transform` and the checker), so no door bypasses the validator.
 */
export function assertAst(value: unknown, options: AstValidationOptions = {}): void {
  const result = validateAst(value, options);
  if (!result.ok) {
    const first = result.errors[0];
    throw new Error(`Invalid AST at ${first.path || '/'}: ${first.reason}`);
  }
}

/**
 * How many values (nodes, records, arrays and leaves) a validation visits at
 * most before refusing the whole value as too large.
 *
 * A million is far beyond any program a person writes — a source line yields
 * a handful of values per token — while bounding the work at well under a
 * second. Cyclic values are refused by the same limit.
 */
export const DEFAULT_MAX_VALUES = DEFAULT_LIMITS.maxAstValues;

/** How many errors a refusal reports at most. */
export const MAX_ERRORS = 100;

export interface AstValidationIssue {
  /** JSON pointer (RFC 6901) to the offending value; `''` is the root. */
  path: string;
  reason: string;
}

export type AstValidationResult =
  | { ok: true }
  | { ok: false; errors: AstValidationIssue[] };

export interface AstValidationOptions {
  /** What the root is: an expression (`Expr`, the default) or a `TypeExpr`. */
  root?: 'expr' | 'typeExpr';
  /** Overrides `DEFAULT_MAX_VALUES`. */
  maxValues?: number;
}

type FieldMap = ReadonlyMap<string, RuntimeSpec>;

function fieldMap(fields: object): FieldMap {
  return new Map(Object.entries(fields) as [string, RuntimeSpec][]);
}

function kindMap(table: object): ReadonlyMap<string, FieldMap> {
  return new Map(Object.entries(table).map(([kind, fields]) => [kind, fieldMap(fields)]));
}

// Maps, not the tables themselves: a discriminator read from the value is
// attacker-chosen, and must never reach `Object.prototype` through a lookup.
const EXPR_KINDS = kindMap(EXPR_SCHEMAS);
const TYPE_EXPR_KINDS = kindMap(TYPE_EXPR_SCHEMAS);
const RECORDS = kindMap(RECORD_SCHEMAS) as ReadonlyMap<RecordName, FieldMap>;

const NO_INVARIANTS: ReadonlyMap<string, Invariant> = new Map();
const EXPR_INVARIANTS: ReadonlyMap<string, Invariant> = new Map(
  Object.entries(INVARIANTS) as [string, Invariant][],
);

const EXPR_SPEC: RuntimeSpec = { t: 'expr' };
const TYPE_EXPR_SPEC: RuntimeSpec = { t: 'typeExpr' };

interface Task {
  value: unknown;
  spec: RuntimeSpec;
  path: string;
}

/** Marks a property already refused, so it is not reported a second time. */
const REFUSED: unique symbol = Symbol('refused');

class TooLarge {
  constructor(readonly path: string) {}
}

function child(path: string, key: string | number): string {
  return `${path}/${String(key).replace(/~/g, '~0').replace(/\//g, '~1')}`;
}

function describe(value: unknown): string {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'an array';
  switch (typeof value) {
    case 'object': {
      const proto = Object.getPrototypeOf(value);
      return proto === Object.prototype || proto === null ? 'an object' : 'a non-plain object';
    }
    case 'function': return 'a function';
    case 'undefined': return 'undefined';
    case 'number': return Number.isFinite(value) ? 'a number' : `a non-finite number`;
    default: return `a ${typeof value}`;
  }
}

/** The JSON category a spec accepts, for picking the branch of a union. */
function categoryOf(spec: RuntimeSpec): string {
  switch (spec.t) {
    case 'string': case 'enum': return 'string';
    case 'number': return 'number';
    case 'boolean': return 'boolean';
    case 'optional': return categoryOf(spec.of);
    case 'oneOf': return 'union';
    default: return 'object';
  }
}

function categoryOfValue(value: unknown): string {
  return value !== null && typeof value === 'object' ? 'object' : typeof value;
}

function expected(spec: RuntimeSpec): string {
  switch (spec.t) {
    case 'string': return spec.label ?? 'a string';
    case 'number':
      if (spec.integer) return spec.min !== undefined ? `an integer of at least ${spec.min}` : 'an integer';
      return 'a finite number';
    case 'boolean': return 'a boolean';
    case 'enum': return `one of ${spec.values.map((v) => JSON.stringify(v)).join(', ')}`;
    case 'array': return 'an array';
    case 'expr': return 'an expression node';
    case 'typeExpr': return 'a type expression node';
    case 'record': return `a ${spec.name}`;
    case 'optional': return expected(spec.of);
    case 'oneOf': return spec.options.map(expected).join(' or ');
  }
}

/** A short, bounded rendering of an attacker-chosen string for a reason. */
function quote(value: string): string {
  return JSON.stringify(value.length > 40 ? `${value.slice(0, 40)}...` : value);
}

class Walk {
  readonly errors: AstValidationIssue[] = [];
  private readonly stack: Task[] = [];

  constructor(private budget: number) {}

  run(root: Task): void {
    this.stack.push(root);
    while (this.stack.length > 0 && this.errors.length < MAX_ERRORS) {
      const task = this.stack.pop()!;
      if (--this.budget < 0) throw new TooLarge(task.path);
      this.check(task);
    }
  }

  private fail(path: string, reason: string): void {
    if (this.errors.length < MAX_ERRORS) this.errors.push({ path, reason });
  }

  /** Pushes tasks so that they pop in the order given. */
  private schedule(tasks: Task[]): void {
    for (let i = tasks.length - 1; i >= 0; i--) this.stack.push(tasks[i]);
  }

  private check({ value, spec, path }: Task): void {
    switch (spec.t) {
      case 'string':
        if (typeof value !== 'string') {
          this.fail(path, `expected ${expected(spec)}, got ${describe(value)}`);
        } else if (spec.pattern && !spec.pattern.test(value)) {
          this.fail(path, `expected ${expected(spec)}, got ${quote(value)}`);
        }
        return;
      case 'number':
        if (typeof value !== 'number' || !Number.isFinite(value)) {
          this.fail(path, `expected ${expected(spec)}, got ${describe(value)}`);
        } else if (spec.integer && !Number.isInteger(value)) {
          this.fail(path, `expected ${expected(spec)}, got ${value}`);
        } else if (spec.min !== undefined && value < spec.min) {
          this.fail(path, `expected ${expected(spec)}, got ${value}`);
        }
        return;
      case 'boolean':
        if (typeof value !== 'boolean') this.fail(path, `expected a boolean, got ${describe(value)}`);
        return;
      case 'enum':
        if (typeof value !== 'string' || !spec.values.includes(value)) {
          this.fail(path, `expected ${expected(spec)}, got ${typeof value === 'string' ? quote(value) : describe(value)}`);
        }
        return;
      case 'optional':
        // Only reachable as a field spec, where absence is handled already.
        if (value !== undefined) this.schedule([{ value, spec: spec.of, path }]);
        return;
      case 'oneOf': {
        const category = categoryOfValue(value);
        const option = spec.options.find((o) => categoryOf(o) === category);
        if (option) this.schedule([{ value, spec: option, path }]);
        else this.fail(path, `expected ${expected(spec)}, got ${describe(value)}`);
        return;
      }
      case 'array': {
        const elements = this.readArray(value, path);
        if (elements) {
          if (spec.minItems !== undefined && elements.length < spec.minItems) {
            this.fail(path, `expected at least ${spec.minItems} item${spec.minItems === 1 ? '' : 's'}, got ${elements.length}`);
          }
          if (spec.uniqueBy !== undefined) this.checkUnique(elements, spec.uniqueBy, path);
          this.schedule(elements.map((element, i) => ({ value: element, spec: spec.of, path: child(path, i) })));
        }
        return;
      }
      case 'record': {
        const fields = this.readObject(value, path, expected(spec));
        if (fields) this.checkFields(fields, RECORDS.get(spec.name)!, path, undefined);
        return;
      }
      case 'expr':
        this.checkNode(value, path, 'type', EXPR_KINDS, 'expression', EXPR_INVARIANTS);
        return;
      case 'typeExpr':
        this.checkNode(value, path, 'kind', TYPE_EXPR_KINDS, 'type expression');
        return;
    }
  }

  /**
   * Refuses a repeated name among the elements. The name is read from each
   * element's own data descriptor, never through a getter.
   */
  private checkUnique(elements: unknown[], field: string, path: string): void {
    const seen = new Set<string>();
    elements.forEach((element, i) => {
      if (element === null || typeof element !== 'object') return;
      const descriptor = Object.getOwnPropertyDescriptor(element, field);
      if (!descriptor || !('value' in descriptor) || typeof descriptor.value !== 'string') return;
      if (seen.has(descriptor.value)) {
        this.fail(child(child(path, i), field), `duplicate ${field} ${quote(descriptor.value)}`);
      }
      seen.add(descriptor.value);
    });
  }

  private checkNode(
    value: unknown, path: string, disc: string, kinds: ReadonlyMap<string, FieldMap>, what: string,
    invariants: ReadonlyMap<string, Invariant> = NO_INVARIANTS,
  ): void {
    const fields = this.readObject(value, path, `${what === 'expression' ? 'an' : 'a'} ${what} node`);
    if (!fields) return;
    const discPath = child(path, disc);
    if (!fields.has(disc)) {
      this.fail(discPath, `missing the ${what} discriminator`);
      return;
    }
    const kind = fields.get(disc);
    if (kind === REFUSED) return;
    if (typeof kind !== 'string') {
      this.fail(discPath, `expected a string, got ${describe(kind)}`);
      return;
    }
    const schema = kinds.get(kind);
    if (!schema) {
      this.fail(discPath, `unknown ${what} kind ${quote(kind)}`);
      return;
    }
    const invariant = invariants.get(kind);
    if (invariant) {
      for (const { field, reason } of invariant(fields)) this.fail(child(path, field), reason);
    }
    this.checkFields(fields, schema, path, disc);
  }

  private checkFields(
    fields: ReadonlyMap<string, unknown>, schema: FieldMap, path: string, disc: string | undefined,
  ): void {
    for (const key of fields.keys()) {
      if (key !== disc && !schema.has(key)) this.fail(child(path, key), 'unknown property');
    }
    const tasks: Task[] = [];
    for (const [name, spec] of schema) {
      const value = fields.get(name);
      if (value === REFUSED) continue;
      if (spec.t === 'optional') {
        if (value !== undefined) tasks.push({ value, spec: spec.of, path: child(path, name) });
      } else if (!fields.has(name)) {
        this.fail(child(path, name), 'missing required property');
      } else {
        tasks.push({ value, spec, path: child(path, name) });
      }
    }
    this.schedule(tasks);
  }

  /**
   * The own properties of a plain object, read through their descriptors.
   * Properties refused here are mapped to `REFUSED`.
   */
  private readObject(value: unknown, path: string, wanted: string): Map<string, unknown> | undefined {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) {
      this.fail(path, `expected ${wanted}, got ${describe(value)}`);
      return undefined;
    }
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) {
      this.fail(path, `expected ${wanted}, got a non-plain object`);
      return undefined;
    }
    const keys = Reflect.ownKeys(value);
    if (keys.length > this.budget) throw new TooLarge(path);
    const fields = new Map<string, unknown>();
    for (const key of keys) {
      if (typeof key === 'symbol') {
        this.fail(path, 'symbol-keyed property');
        continue;
      }
      const descriptor = Object.getOwnPropertyDescriptor(value, key)!;
      if (!('value' in descriptor)) {
        this.fail(child(path, key), 'accessor property (getter or setter)');
        fields.set(key, REFUSED);
      } else if (!descriptor.enumerable) {
        this.fail(child(path, key), 'non-enumerable property');
        fields.set(key, REFUSED);
      } else {
        fields.set(key, descriptor.value);
      }
    }
    return fields;
  }

  /** The elements of a real, dense array with no other own properties. */
  private readArray(value: unknown, path: string): unknown[] | undefined {
    if (!Array.isArray(value)) {
      this.fail(path, `expected an array, got ${describe(value)}`);
      return undefined;
    }
    if (Object.getPrototypeOf(value) !== Array.prototype) {
      this.fail(path, 'expected an array, got a non-plain array');
      return undefined;
    }
    const length: unknown = Object.getOwnPropertyDescriptor(value, 'length')?.value;
    if (typeof length !== 'number') {
      this.fail(path, 'expected an array, got an array without a length');
      return undefined;
    }
    if (length > this.budget) throw new TooLarge(path);
    if (Reflect.ownKeys(value).length !== length + 1) {
      this.fail(path, 'array with holes or extra properties');
      return undefined;
    }
    const elements: unknown[] = [];
    let refused = false;
    for (let i = 0; i < length; i++) {
      const descriptor = Object.getOwnPropertyDescriptor(value, i);
      if (!descriptor) {
        this.fail(path, 'array with holes or extra properties');
        return undefined;
      }
      if (!('value' in descriptor)) {
        this.fail(child(path, i), 'accessor property (getter or setter)');
        refused = true;
      } else if (!descriptor.enumerable) {
        this.fail(child(path, i), 'non-enumerable property');
        refused = true;
      } else {
        elements.push(descriptor.value);
      }
    }
    return refused ? undefined : elements;
  }
}

/**
 * Checks that `value` is an Elo AST. Pure: reads the value, never mutates or
 * calls into it, and depends on nothing but its arguments.
 */
export function validateAst(value: unknown, options: AstValidationOptions = {}): AstValidationResult {
  const maxValues = options.maxValues ?? DEFAULT_MAX_VALUES;
  const walk = new Walk(maxValues);
  try {
    walk.run({ value, spec: options.root === 'typeExpr' ? TYPE_EXPR_SPEC : EXPR_SPEC, path: '' });
  } catch (error) {
    if (!(error instanceof TooLarge)) throw error;
    return {
      ok: false,
      errors: [{ path: error.path, reason: `value exceeds the limit of ${maxValues} values (too large, or cyclic): ${raise('maxAstValues')}` }],
    };
  }
  return walk.errors.length === 0 ? { ok: true } : { ok: false, errors: walk.errors };
}
