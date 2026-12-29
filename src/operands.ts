/**
 * What each operand of a stdlib call must be, for the check a target makes at
 * run time when the compiler could not make it.
 *
 * The signature table (`typedefs.ts`) says what a function accepts. The compiler
 * enforces it on operands whose type it knows. An operand of unknown type used
 * to reach the target's own operator or method, which accepts more than Elo
 * does: a checksum behind Ruby's `sum`, a character walk behind Python's `map`,
 * a coercion behind every JavaScript operator. Each was fixed where it was
 * reported. This is the table for all of them, derived and not written down, so
 * a function added tomorrow is covered the day its signature is.
 *
 * The check itself is `kArg` / `k_arg` in `runtime.ts`, applied by the shared
 * walk (`compilers/_emit.ts`) and not by each binding. SQL has none: PostgreSQL
 * types every expression before it runs it.
 */
import { TypeKind } from './types';
import { eloTypeDefs } from './typedefs';

/** The kinds a value can have at run time, as `typeOf` names them. */
export type ValueKind =
  | 'Null' | 'Bool' | 'Int' | 'Float' | 'String' | 'List' | 'Tuple'
  | 'DateTime' | 'Duration' | 'Interval' | 'Function';

/** Date and Datetime are one kind of value; an Int stands where a Float is asked. */
const VALUE_KINDS: Record<TypeKind, readonly ValueKind[] | null> = {
  int: ['Int'],
  float: ['Int', 'Float'],
  bool: ['Bool'],
  null: ['Null'],
  string: ['String'],
  array: ['List'],
  object: ['Tuple'],
  date: ['DateTime'],
  datetime: ['DateTime'],
  duration: ['Duration'],
  interval: ['Interval'],
  // A block is checked where it is passed, by kFn / k_proc.
  fn: null,
  any: null,
};

/**
 * Functions the per-operand check does not cover, and what does.
 *
 * An operator's operands constrain each other (`'a' + 1` is two good operands
 * and one bad sum), so its helper checks them together. A condition takes
 * any value: the walk reads it by one rule, neither null nor false.
 */
export const CHECKED_TOGETHER: ReadonlySet<string> = new Set([
  'add', 'sub', 'mul', 'div', 'mod', 'pow', 'neg', 'pos', 'sqrt',
  'lt', 'gt', 'lte', 'gte', 'eq', 'neq', 'min/2', 'max/2',
  'u32', 'xor32', 'and32', 'or32', 'shl32', 'shr32', 'mul32',
]);
/**
 * Functions with an answer for a value of any kind, the same on every target:
 * `at` is null off a list, `extract` matches nothing outside a string, and
 * `deepMerge` replaces what is not a record.
 */
export const TOTAL: ReadonlySet<string> = new Set(['at', 'extract', 'deepMerge']);
export const CONDITIONS: ReadonlySet<string> = new Set(['and', 'or', 'not', 'assert']);

/**
 * The kinds a value of a type has when it runs, for a type the compiler holds
 * without having seen the value built. Null where no kind says it: a function
 * is checked where it is called, and `any` promises nothing.
 */
export function kindsOfType(kind: TypeKind): readonly ValueKind[] | null {
  return VALUE_KINDS[kind];
}

const cache = new Map<string, ReadonlyArray<readonly ValueKind[] | null>>();

/**
 * The kinds each operand of `name` accepts, or null where any value is fine or
 * something else checks it.
 */
export function operandKinds(name: string, arity: number): ReadonlyArray<readonly ValueKind[] | null> {
  const key = `${name}/${arity}`;
  let kinds = cache.get(key);
  if (kinds === undefined) {
    kinds = computeKinds(name, arity);
    cache.set(key, kinds);
  }
  return kinds;
}

function computeKinds(name: string, arity: number): Array<readonly ValueKind[] | null> {
  const unchecked = Array.from({ length: arity }, () => null);
  if (CHECKED_TOGETHER.has(name) || CHECKED_TOGETHER.has(`${name}/${arity}`)) return unchecked;
  // The message of an assertion is a text, whatever its condition is.
  if (name === 'assert' && arity === 2) return [null, ['String']];
  if (TOTAL.has(name) || CONDITIONS.has(name)) return unchecked;
  // The path of patch() is typed as the function a datapath is, and is a list.
  if (name === 'patch') return [null, ['List'], null];

  const signatures = eloTypeDefs.signaturesOf(name).filter((sig) => sig.length === arity);
  if (signatures.length === 0) return unchecked;
  return unchecked.map((_, position) => {
    const accepted = new Set<ValueKind>();
    for (const signature of signatures) {
      const kinds = VALUE_KINDS[signature[position].kind];
      if (kinds === null) return null;
      for (const kind of kinds) accepted.add(kind);
    }
    return [...accepted];
  });
}
