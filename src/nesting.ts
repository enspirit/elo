/**
 * How deep a program nests, and how wide its unions are, refused past a small
 * number.
 *
 * Every slow compile and every costly run so far was one construct inside
 * itself more times than a person writes it: `let` in `let`, a record in a
 * record, a function in a function, a call in a call, a guard in a guard, a
 * type in a type, a union of many members.
 * The stages are bounded each in its own way (`maxDepth`, `maxTypeSize`,
 * `maxWorkPerNode`), and those bounds are high because they are about any
 * program. These are about the programs people write, and are low: a program
 * that passes them is refused nowhere else for its shape, and one that does
 * not is refused here, at once, by name. Calls are the exception
 * (`maxCallDepth`, 256): a call in a call is measured cheap on every target,
 * and a pipe of ten steps is ten of them.
 *
 * Called on what the parser answers and wherever an AST enters the compiler,
 * since an AST given to the API never met the parser. The walk keeps its own
 * stack, so its depth is not the host's.
 */
import { Limits, raise } from './limits';

type Nesting = Pick<Limits,
  'maxLetDepth' | 'maxLiteralDepth' | 'maxLambdaDepth' | 'maxCallDepth' | 'maxGuardDepth' | 'maxTypeDepth' | 'maxUnionMembers'>;

/** What each node counts as: [the limit it is held to, what the refusal calls it]. */
const EXPRESSIONS: Record<string, readonly [number, keyof Nesting, string]> = {
  let: [0, 'maxLetDepth', '`let` inside `let`'],
  object: [1, 'maxLiteralDepth', 'records and lists inside one another'],
  array: [1, 'maxLiteralDepth', 'records and lists inside one another'],
  lambda: [2, 'maxLambdaDepth', 'functions inside one another'],
  // A call in an operand of a call: `patch(x, .a, patch(…))`. An operator is not one.
  function_call: [4, 'maxCallDepth', 'calls inside one another'],
  apply: [4, 'maxCallDepth', 'calls inside one another'],
  guard: [5, 'maxGuardDepth', 'guards and checks inside one another'],
};
const TYPES: Record<string, readonly [number, keyof Nesting, string]> = {
  type_schema: [3, 'maxTypeDepth', 'types inside one another'],
  array_type: [3, 'maxTypeDepth', 'types inside one another'],
  subtype_constraint: [3, 'maxTypeDepth', 'types inside one another'],
};

function own(node: object, key: string): unknown {
  return Object.prototype.hasOwnProperty.call(node, key) ? (node as Record<string, unknown>)[key] : undefined;
}

/** Refuses an expression, or a type, that nests deeper or unites more than `limits` allow. */
export function assertNesting(root: unknown, limits: Nesting): void {
  // [a value of the AST, the depths it is read at: let, literal, lambda, type, call, guard]
  const stack: Array<[unknown, readonly number[]]> = [[root, [0, 0, 0, 0, 0, 0]]];
  while (stack.length > 0) {
    const [value, depths] = stack.pop()!;
    if (value === null || typeof value !== 'object') continue;
    if (Array.isArray(value)) {
      for (const item of value) stack.push([item, depths]);
      continue;
    }
    let within = depths;
    const type = own(value, 'type');
    const kind = own(value, 'kind');
    const counted = (typeof type === 'string' && Object.prototype.hasOwnProperty.call(EXPRESSIONS, type) ? EXPRESSIONS[type] : undefined)
      ?? (typeof kind === 'string' && Object.prototype.hasOwnProperty.call(TYPES, kind) ? TYPES[kind] : undefined);
    if (counted !== undefined) {
      const [slot, limit, what] = counted;
      const deeper = depths.slice();
      deeper[slot]++;
      if (deeper[slot] > limits[limit]) {
        throw new Error(`Too deep: ${what}, more than ${limits[limit]} times: ${raise(limit)}`);
      }
      within = deeper;
    }
    if (kind === 'union_type') {
      const members = own(value, 'types');
      if (Array.isArray(members) && members.length > limits.maxUnionMembers) {
        throw new Error(`Too wide: a union of ${members.length} types, more than ${limits.maxUnionMembers}: ${raise('maxUnionMembers')}`);
      }
    }
    for (const key of Object.keys(value)) stack.push([own(value, key), within]);
  }
}
