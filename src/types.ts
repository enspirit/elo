/**
 * Elo type system
 *
 * One type, carrying everything anyone knows about a value.
 *
 * There used to be two. `EloType` was a flat enum of 13 kinds — no field
 * types, no element types, no unions — and the checker carried a structural
 * lattice of its own (`CheckType`) because the language is richer than that:
 *
 *     let Order = { lines: [{ price: Int }], label: String } in _ |> Order
 *
 * is parsed, and validated and coerced at runtime, against exactly that shape.
 * The shape was in the AST and enforced; only the compiler threw it away. So
 * the checker was more precise than the compiler by construction, the two had
 * to be cross-checked against each other, and the SQL binding grew a third,
 * ad-hoc notion of type to make up the difference.
 *
 * ## The one invariant
 *
 * **`kind` is always the kind dispatch sees.** Everything else is precision
 * hanging off it, and nothing is obliged to look.
 *
 * That is what keeps the type system simple while the type is rich:
 *
 *  - `signatureKey` and `typeGeneralizations` key on `kind` alone, through
 *    `typeName`. So the signature table has no notion of field or element
 *    types, and `{ a: Int }` and `{ b: String }` are both `object` to every
 *    signature in it — exactly as before.
 *  - Nothing matches types *structurally* to choose an implementation, so
 *    there is no assignability relation to define: "does `{a: Int, b: Int}`
 *    satisfy `{a: Int}`?" never arises, and there is no variance to get wrong.
 *  - A union whose members disagree has kind `any`, because `any` is precisely
 *    what dispatch means by "I cannot resolve this". It still carries its
 *    members, so the checker can resolve it one member at a time.
 *
 * The projection is therefore *materialised* rather than computed: there is no
 * `project()` to call and no way to forget to call it.
 */

import { spend } from './work';
import { TextNumbers } from './lookup';
import { DEFAULT_LIMITS, Limits, raise } from './limits';
import type { Expr } from './ast';

/**
 * Primitive type kinds in Elo
 */
export type TypeKind = 'int' | 'float' | 'bool' | 'null' | 'string' | 'date' | 'datetime' | 'duration' | 'interval' | 'fn' | 'object' | 'array' | 'any';

/** One declared attribute of an object. */
export interface SchemaProp {
  key: string;
  type: EloType;
  /** `:? Int` — the attribute may be absent. */
  optional: boolean;
}

/**
 * What an object says about attributes it does not declare.
 *
 * - `closed` (the default): rejected at runtime, so they cannot exist.
 * - `ignored` (`{ …, ... }`): allowed in, but **stripped from the coerced
 *   value**, so they cannot be read either. Strict, like `closed`, for anything
 *   downstream.
 * - a type (`{ …, ...: Int }`): allowed, and read at that type.
 */
export type Extras = 'closed' | 'ignored' | EloType;

/**
 * An Elo type.
 *
 * `kind` is what dispatch sees and is always present. The rest is what the
 * author wrote down, where anyone worked it out; absent means "unknown", which
 * is what every one of these used to be.
 */
export interface EloType {
  /** The kind dispatch sees. See the invariant in this module's header. */
  kind: TypeKind;
  /**
   * The declared attributes of an `object`, in the order written.
   *
   * An attribute absent from this list is *unknown*, never forbidden: this
   * says what a read produces, and `extras` says what is allowed.
   */
  props?: readonly SchemaProp[];
  /** What an `object` does with attributes `props` does not declare. */
  extras?: Extras;
  /** What an `array` holds. */
  element?: EloType;
  /**
   * The alternatives of a union.
   *
   * Present when a value is one of several types. `kind` is their agreed kind
   * where they have one and `any` otherwise, so dispatch needs no awareness of
   * unions at all.
   */
  members?: readonly EloType[];
  /** What a `fn` returns. */
  result?: EloType;
  /**
   * Which function or path of the program a `fn` is, for the checker in strict
   * mode. Two of them are two types whatever they return, so that a choice
   * between two functions keeps both.
   */
  origin?: number;
}

/**
 * A type per AST node, keyed on node identity.
 *
 * What the type checker found, for `transform` to consult where its own
 * inference says `any` — `_ |> Order` is opaque to the transform, and
 * `order.total` with it, even though the author declared the field. Node
 * identity is the key because the checker and the transform walk the same AST
 * object.
 */
export type TypeAnnotations = ReadonlyMap<Expr, EloType>;

/**
 * Type constants for convenience
 */
export const Types = {
  int: { kind: 'int' } as EloType,
  float: { kind: 'float' } as EloType,
  bool: { kind: 'bool' } as EloType,
  null: { kind: 'null' } as EloType,
  string: { kind: 'string' } as EloType,
  date: { kind: 'date' } as EloType,
  datetime: { kind: 'datetime' } as EloType,
  duration: { kind: 'duration' } as EloType,
  interval: { kind: 'interval' } as EloType,
  fn: { kind: 'fn' } as EloType,
  object: { kind: 'object' } as EloType,
  array: { kind: 'array' } as EloType,
  any: { kind: 'any' } as EloType,
} as const;

/**
 * The type of no value: what `fail` answers, and an element of `[]`. A union of
 * nothing, so what is asked of each member holds, and a union it is part of is
 * one of the others. Only strict typing makes one.
 */
export const NEVER: EloType = { kind: 'any', members: [] };

/** Whether no value is of this type. */
export function isNever(t: EloType): boolean {
  return t.members !== undefined && t.members.length === 0;
}

/** Whether a type is the one of `[]`, which is a list of any type. */
function isEmptyList(t: EloType): boolean {
  return t.kind === 'array' && t.element !== undefined && isNever(t.element);
}

// ---------------------------------------------------------------------------
// Building a type
// ---------------------------------------------------------------------------

/**
 * Refuses a name written twice among the keys of one object, literal or type.
 *
 * Every target keeps the last value of a repeated key, and a reader of the
 * list sees the first: whichever the type follows, something else disagrees.
 * An object has each name once, so the pair is not given an order.
 */
export function distinctKeys(keys: Iterable<string>): void {
  const seen = new Set<string>();
  for (const key of keys) {
    if (seen.has(key)) {
      throw new Error(`'${key}' is written twice in the same object: a name can be given once.`);
    }
    seen.add(key);
  }
}

/** An `object` of known shape. It cannot hold a name twice. */
export function objectOf(props: readonly SchemaProp[], extras: Extras = 'closed'): EloType {
  distinctKeys(props.map((prop) => prop.key));
  return { kind: 'object', props, extras };
}

/** An `array` of known element type. */
export function arrayOf(element: EloType): EloType {
  return { kind: 'array', element };
}

/** A `fn` returning a known type. */
export function fnOf(result: EloType): EloType {
  return { kind: 'fn', result };
}

/**
 * Most distinct members a union may have: the limit `maxInferredUnionMembers`
 * of the compile in progress. A compile is one synchronous run, and its entry
 * points say what its limit is (`unionsOf`) before anything forms a type; it
 * is kept here, like the steps of `work.ts`, because a type is joined from
 * places that have no compile in hand (`inferType` on a node).
 */
let maxUnionMembers = DEFAULT_LIMITS.maxInferredUnionMembers;

/** Says how wide a union the compile that starts now may form. */
export function unionsOf(limits: Pick<Limits, 'maxInferredUnionMembers'>): void {
  maxUnionMembers = limits.maxInferredUnionMembers;
}

/**
 * Combine the types of several alternatives into one.
 *
 * Identical types collapse, so a union is only ever built where there is a
 * real choice. An unknown among them makes the whole thing unknown: nothing
 * can be said about a value that might be anything.
 *
 * The result's `kind` is the members' agreed kind, or `any` when they disagree
 * — which is the invariant this module is built on.
 */
export function join(given: readonly EloType[]): EloType {
  if (given.length === 0) return Types.any;
  if (given.some(isUnknown)) return Types.any;
  // The same type given twice is given once: a list of a thousand reads of
  // one field is a thousand times the same union, not a thousand unions.
  const types = given.length === 1 ? given : [...new Set(given)];
  if (types.length === 1) return types[0];
  // And the same two are joined once: a choice between two values is written
  // as often as the program likes.
  if (types.length !== 2) return joinDistinct(types);
  let row = JOINED.get(types[0]);
  if (row === undefined) JOINED.set(types[0], (row = new WeakMap()));
  let joined = row.get(types[1]);
  if (joined === undefined) row.set(types[1], (joined = joinDistinct(types)));
  return joined;
}

const JOINED = new WeakMap<EloType, WeakMap<EloType, EloType>>();

function joinDistinct(types: readonly EloType[]): EloType {

  // A union is flat: a member that is itself a union contributes its members.
  // So a chain of `T | Null` definitions never nests, and whether null is among
  // the members is answered by looking at them.
  const all = types.flatMap((type) => type.members ?? [type]);
  spend(all.length);
  // An empty list is also a list of what the others hold.
  const isOther = (type: EloType) => type.kind === 'array' && !isEmptyList(type);
  const flat = all.some(isEmptyList) && all.some(isOther) ? all.filter((type) => !isEmptyList(type)) : all;
  if (flat.length === 0) return NEVER;

  // Deduplicate by interned id: two types share an id exactly when
  // structurallyEquals calls them equal, and each shared subtree is numbered once.
  const interner = sharedInterner();
  const unique: EloType[] = [];
  const seen = new Set<number>();
  for (const type of flat) {
    const id = interner.idOf(type);
    if (!seen.has(id)) {
      seen.add(id);
      unique.push(type);
    }
  }
  if (unique.length === 1) return unique[0];
  // Every use of a union looks at each member, so a wide one is refused where
  // it is formed: a small limit, which a program a person wrote does not meet.
  if (unique.length > maxUnionMembers) {
    throw new Error(
      `Too wide: a value that is one of ${unique.length} types, more than ${maxUnionMembers}: ` +
      `${raise('maxInferredUnionMembers')}`
    );
  }

  const kinds = new Set(unique.map((t) => t.kind));
  // The same union written twice is one type, so that what is kept per type
  // (its fields, its text) is kept for a union made again at each use.
  return interner.same({ kind: kinds.size === 1 ? unique[0].kind : 'any', members: unique });
}

/**
 * A value that may be absent is a union with Null — `:? Int` is `Int|Null`.
 *
 * Modelling it that way rather than as its own case means the union rules
 * already do the work: an operation must hold for every member, and `Null` is
 * a member no arithmetic signature accepts. So `k.a + 1` on an optional field
 * is reported for exactly the reason it is wrong.
 */
export function nullable(inner: EloType): EloType {
  return join([inner, Types.null]);
}

// ---------------------------------------------------------------------------
// Asking about a type
// ---------------------------------------------------------------------------

/**
 * Equality as **dispatch** means it: by kind.
 *
 * `{ a: Int }` and `{ b: String }` are equal here, because they are the same
 * `object` to every signature in the table. For "are these the same type",
 * which is a different question, see `structurallyEquals`.
 */
export function typeEquals(a: EloType, b: EloType): boolean {
  return a.kind === b.kind;
}

/**
 * Equality as a reader means it: all the way down.
 *
 * Used to collapse unions, to compare the branches of an `if`, and to tell
 * whether two visits to one node agreed — all cases where kind-equality would
 * call two different types the same and lose something.
 */
export function structurallyEquals(a: EloType, b: EloType): boolean {
  const interner = sharedInterner();
  return interner.idOf(a) === interner.idOf(b);
}

/** A number two types share exactly when they are structurally equal, for the compile in progress. */
export function typeId(type: EloType): number {
  return sharedInterner().idOf(type);
}

/** A type and every type it is built from, each once. */
export function typesWithin(type: EloType): ReadonlySet<EloType> {
  const found = new Set([type]);
  // A set visits what is added to it on the way.
  for (const each of found) {
    const children = childrenOf(each);
    spend(children.length);
    for (const child of children) found.add(child);
  }
  return found;
}

/**
 * Numbers each distinct structure once, so equality is a comparison of ids.
 *
 * A type is a tree in principle but a graph in practice: one definition can
 * name an earlier one twice. Walking it as a tree doubles the work per shared
 * level. Here each node is numbered after its children, and a node reached
 * again is answered from the table, so the work is linear in the number of
 * distinct nodes. Two types get the same id exactly when they have the same
 * kind, members, element, result, extras and properties (the fields
 * `structurallyEquals` has always compared), in the same order.
 */
class TypeInterner {
  /** By text, and not in a Map: the text of a record is as long as the record is wide. */
  private readonly ids = new TextNumbers();
  private readonly memo = new WeakMap<EloType, number>();
  /** What this table retains, in characters. */
  get size(): number {
    return this.ids.size;
  }

  idOf(root: EloType): number {
    const known = this.memo.get(root);
    if (known !== undefined) return known;
    // Post-order with an explicit stack: a type may nest deeper than the call
    // stack allows, so it is never walked by recursion.
    const stack: { node: EloType; expanded: boolean }[] = [{ node: root, expanded: false }];
    const open = new Set<EloType>();
    while (stack.length > 0) {
      const frame = stack[stack.length - 1];
      if (this.memo.has(frame.node)) {
        stack.pop();
      } else if (!frame.expanded) {
        // A node still open below us is one of its own descendants: a cycle.
        if (open.has(frame.node)) throw new Error('A type cannot contain itself');
        frame.expanded = true;
        open.add(frame.node);
        const children = childrenOf(frame.node);
        spend(children.length);
        for (const child of children) {
          if (!this.memo.has(child)) stack.push({ node: child, expanded: false });
        }
      } else {
        // Every child is numbered by now, so the node's own id is a lookup.
        stack.pop();
        open.delete(frame.node);
        this.memoize(frame.node);
      }
    }
    return this.memo.get(root)!;
  }

  /** The first type of this structure the table was given. */
  same(t: EloType): EloType {
    const id = this.idOf(t);
    const first = this.firsts.get(id);
    if (first === undefined) this.firsts.set(id, t);
    return first ?? t;
  }
  private readonly firsts = new Map<number, EloType>();

  private memoize(t: EloType): void {
    this.memo.set(t, this.ids.of(this.signature(t)));
  }

  private signature(t: EloType): string {
    // Length-prefixed text, so no field can run into the next one.
    const text = (value: string) => `${value.length}:${value}`;
    const id = (child: EloType) => this.memo.get(child)!;
    let sig = text(t.kind);
    if (t.members !== undefined) sig += `m${t.members.length}(${t.members.map(id).join(',')})`;
    if (t.element !== undefined) sig += `e${id(t.element)}`;
    if (t.result !== undefined) sig += `r${id(t.result)}`;
    if (t.origin !== undefined) sig += `o${t.origin}`;
    if (t.extras !== undefined) {
      sig += typeof t.extras === 'string' ? `x${text(t.extras)}` : `X${id(t.extras)}`;
    }
    if (t.props !== undefined) {
      const props = t.props.map((prop) =>
        text(prop.key) + (prop.optional === undefined ? 'u' : prop.optional ? 't' : 'f') + id(prop.type));
      sig += `p${t.props.length}(${props.join('')})`;
    }
    return sig;
  }
}

/**
 * The table two comparisons share, so that a wide type compared N times is
 * numbered once and not N times. Ids mean nothing across tables: a caller takes
 * the table once and compares ids it got from that one.
 *
 * It is let go between two compiles when it has grown, so a long-lived host
 * does not keep every type it ever compiled, and never during one: let go at
 * each use past a size, a single type larger than that size was numbered
 * again at every comparison.
 */
let currentInterner = new TypeInterner();
const MAX_INTERNED_CHARACTERS = 1_000_000;

function sharedInterner(): TypeInterner {
  return currentInterner;
}

/** Called where a compile starts: the types of the one before are not kept past a size. */
export function releaseTypeTable(): void {
  if (currentInterner.size > MAX_INTERNED_CHARACTERS) currentInterner = new TypeInterner();
}

/** The types a type is built from, in the order `signature` reads them. */
function childrenOf(t: EloType): EloType[] {
  const children: EloType[] = [];
  if (t.members !== undefined) children.push(...t.members);
  if (t.element !== undefined) children.push(t.element);
  if (t.result !== undefined) children.push(t.result);
  if (t.extras !== undefined && typeof t.extras !== 'string') children.push(t.extras);
  if (t.props !== undefined) for (const prop of t.props) children.push(prop.type);
  return children;
}

/**
 * Check if a type is numeric (int or float)
 */
export function isNumeric(t: EloType): boolean {
  return t.kind === 'int' || t.kind === 'float';
}

/**
 * Check if a type is temporal (date, datetime, or duration)
 */
export function isTemporal(t: EloType): boolean {
  return t.kind === 'date' || t.kind === 'datetime' || t.kind === 'duration' || t.kind === 'interval';
}

/**
 * True when *nothing* is known about the type, so a diagnostic would be a
 * guess.
 *
 * Not the same as `kind === 'any'`: a union of disagreeing members has kind
 * `any`, because that is what dispatch can do with it, and yet its members are
 * known. `Int|String` is not unknown.
 */
export function isUnknown(t: EloType): boolean {
  return t.kind === 'any' && t.members === undefined;
}

/** Check if a type is known (not `any`) */
export function isKnown(t: EloType): boolean {
  return t.kind !== 'any';
}

/** True when the type admits null. */
export function isNullable(t: EloType): boolean {
  if (t.kind === 'null') return true;
  return t.members !== undefined && t.members.some(isNullable);
}

/**
 * The same type with null ruled out — what a null check, or an `|` fallback,
 * establishes. Returns the type unchanged when it admitted no null.
 */
export function stripNull(t: EloType): EloType {
  if (t.members === undefined) return t;
  const members = t.members.filter((m) => !isNullable(m));
  if (members.length === 0) return t;
  return join(members);
}

/** The declared attributes by name, for a shape read often enough to need it. */
const propertyIndex = new WeakMap<readonly SchemaProp[], ReadonlyMap<string, SchemaProp>>();

/**
 * The attribute a shape declares under a name, of which `objectOf` has made
 * sure there is one. Indexed: N reads of a shape of N attributes scan it
 * N times otherwise.
 */
export function declaredProperty(type: EloType, property: string): SchemaProp | undefined {
  if (type.props === undefined) return undefined;
  let index = propertyIndex.get(type.props);
  if (index === undefined) {
    const byName = new Map<string, SchemaProp>();
    for (const prop of type.props) if (!byName.has(prop.key)) byName.set(prop.key, prop);
    index = byName;
    propertyIndex.set(type.props, index);
  }
  return index.get(property);
}

/** Whether an object type declares an attribute of this name. */
export function declaresProperty(type: EloType, property: string): boolean {
  return declaredProperty(type, property) !== undefined;
}

/** `T|Null` of an optional attribute, made once: every read of it made it again. */
const OPTIONAL_TYPES = new WeakMap<SchemaProp, EloType>();
function optionalType(prop: SchemaProp): EloType {
  let type = OPTIONAL_TYPES.get(prop);
  if (type === undefined) OPTIONAL_TYPES.set(prop, (type = nullable(prop.type)));
  return type;
}

/**
 * The type reading `property` off `type` produces, where that is known.
 *
 * `any` for anything else: an object of unknown shape, an attribute the shape
 * does not declare, or a read off something that is not an object at all. An
 * optional attribute reads as nullable, because that is what it is.
 */
export function propertyType(type: EloType, property: string): EloType {
  const prop = declaredProperty(type, property);
  // `:?` is the author's own statement that the attribute may be absent, so an
  // optional one reads as `T|Null` and using it as a T is reported.
  if (prop) return prop.optional ? optionalType(prop) : prop.type;
  // `{ …, ...: Int }` says what an undeclared attribute holds when it is
  // there, and nothing says that it is: the read is `Int|Null`. A type is a
  // promise about the value, and a bare operator is written on that promise.
  if (type.extras !== undefined && typeof type.extras !== 'string') return nullable(type.extras);
  return Types.any;
}

/**
 * Get a string representation of a type for function naming.
 *
 * The dispatch key, so `kind` and nothing else — see the module header.
 */
export function typeName(t: EloType): string {
  return t.kind;
}

/**
 * Name a type the way an author would recognise it, which is the way they
 * wrote it.
 */
export function describeType(t: EloType): string {
  let described = descriptions.get(t);
  if (described === undefined) {
    described = describeWithin(t, { left: MAX_DESCRIBED_NAMES });
    descriptions.set(t, described);
  }
  return described;
}

/** One type can be named by thousands of diagnostics, so its text is made once. */
const descriptions = new WeakMap<EloType, string>();

/**
 * Most names one description writes. A type reused at every level has 2^N paths,
 * so the walk stops here and writes '…' for the rest: the text, and the depth of
 * the recursion, are bounded by this number whatever the type.
 */
const MAX_DESCRIBED_NAMES = 50;
const MAX_DESCRIBED_KEY = 60;
const shortKey = (key: string): string => (key.length <= MAX_DESCRIBED_KEY ? key : `${key.slice(0, MAX_DESCRIBED_KEY)}…`);

/** `describeType`, spending one unit of `budget` per name written. */
function describeWithin(t: EloType, budget: { left: number }): string {
  if (budget.left <= 0) return '…';
  budget.left--;
  spend();
  if (isNever(t)) return 'Nothing';
  if (isEmptyList(t)) return '[]';
  const describe = (u: EloType) => describeWithin(u, budget);
  if (t.members !== undefined) return t.members.map(describe).join('|');
  switch (t.kind) {
    case 'object': {
      if (t.props === undefined) return 'Object';
      // Stops with the budget: an attribute costs its name even when its type is
      // no longer written.
      const props: string[] = [];
      for (const p of t.props) {
        if (budget.left <= 0) {
          props.push('…');
          break;
        }
        props.push(`${shortKey(p.key)}${p.optional ? ' :?' : ':'} ${describe(p.type)}`);
      }
      if (t.extras === 'ignored') props.push('...');
      else if (t.extras !== undefined && t.extras !== 'closed') props.push(`...: ${describe(t.extras)}`);
      return `{ ${props.join(', ')} }`;
    }
    case 'array':
      return t.element === undefined ? 'List' : `[${describe(t.element)}]`;
    case 'fn':
      return 'Function';
    case 'any':
      return 'Any';
    default:
      return t.kind.charAt(0).toUpperCase() + t.kind.slice(1);
  }
}

/**
 * What a built-in type name stands for.
 *
 * One table, because there is one type system: the checker reads it to resolve
 * `Int` in `{ a: Int }`, and so does the transform, through `typeExprType`.
 */
export const BUILTIN_TYPES: Readonly<Record<string, EloType>> = {
  Any: Types.any,
  Null: Types.null,
  String: Types.string,
  Int: Types.int,
  Float: Types.float,
  Bool: Types.bool,
  Boolean: Types.bool,
  Date: Types.date,
  Datetime: Types.datetime,
  Duration: Types.duration,
  // `Data` is the plain-data contract: it validates that a value is data and
  // parses a JSON string, but says nothing about the shape that comes out.
  Data: Types.any,
};

/**
 * The type of a value that is one of several: theirs when they are of one kind,
 * unknown otherwise. Taking the first branch's emitted an unchecked operation on
 * the other one's value.
 */
export function branchType(types: readonly EloType[]): EloType {
  return types.every((type) => type.kind === types[0].kind) ? join(types) : Types.any;
}
