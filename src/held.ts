/**
 * What is known of the input, by how it was read.
 *
 * Under a declared input type (`--input-type T`) the input is read once, as
 * `_ |> T` reads it, or trusted to be of that type already. Either way the
 * value, its fields and the elements of its lists are of the types `T` names,
 * and an operation on one of them needs no check of its own.
 *
 * A node is *held* to its type when its value, and everything inside it, is of
 * the type the transform worked out. It is read off how the node is built, one
 * step per node as it is built, and never off a type alone: a type the checker
 * gave (a parameter of a function that is called, a value narrowed by a test)
 * chooses the implementation of a call and is checked when the program runs.
 *
 * `_emit.ts` asks `isHeld` where it asks whether an operand is proven.
 */
import { IRExpr, inferType } from './ir';
import { EloType, propertyType } from './types';

const HELD = new WeakSet<IRExpr>();

export function isHeld(ir: IRExpr): boolean {
  return HELD.has(ir);
}

/** Functions that answer the very elements of the list they are given. */
const SAME_ELEMENTS: ReadonlySet<string> = new Set(['filter', 'sortBy', 'sort', 'reverse', 'unique']);

/** Which parameter of its function each of these gives the elements of its list to. */
const GIVES_ELEMENTS: ReadonlyMap<string, number> = new Map([
  ['map', 0], ['filter', 0], ['any', 0], ['all', 0], ['find', 0], ['sortBy', 0], ['reduce', 1],
]);

/** The type of the elements of a held list, when it says one. */
function elementOf(list: IRExpr | undefined): EloType | undefined {
  if (list === undefined || !HELD.has(list)) return undefined;
  const type = inferType(list);
  return type.kind === 'array' && type.element?.kind !== 'any' ? type.element : undefined;
}

/** The types the parameters of a function written in a call are held to: see `GIVES_ELEMENTS`. */
export function givenElements(fn: string, args: readonly IRExpr[]): { index: number; type: EloType } | undefined {
  const index = GIVES_ELEMENTS.get(fn);
  const type = index === undefined ? undefined : elementOf(args[0]);
  return type === undefined ? undefined : { index: index!, type };
}

/** The type of a call that answers the elements it was given, when they are held. */
export function sameElements(fn: string, args: readonly IRExpr[]): EloType | undefined {
  return SAME_ELEMENTS.has(fn) && elementOf(args[0]) !== undefined ? inferType(args[0]) : undefined;
}

/**
 * Records whether a node just built is held to its type. `held` answers for a
 * name: the type it is held to, when it is.
 */
export function noteHeld(ir: IRExpr, held: (name: string) => EloType | undefined): void {
  if (isHeldTo(ir, held)) HELD.add(ir);
}

function isHeldTo(ir: IRExpr, held: (name: string) => EloType | undefined): boolean {
  const all = (nodes: readonly IRExpr[]): boolean => nodes.every((node) => HELD.has(node));
  switch (ir.type) {
    case 'int_literal':
    case 'float_literal':
    case 'bool_literal':
    case 'null_literal':
    case 'string_literal':
    case 'date_literal':
    case 'datetime_literal':
    case 'duration_literal':
    case 'lambda':
    case 'datapath':
      return true;
    case 'object_literal':
      return ir.properties.every((property) => HELD.has(property.value));
    case 'array_literal':
      // Its element type is read off the first element, and off kinds alone.
      return ir.elementType.kind === 'any';
    case 'variable':
      // The same type, and not one the checker put in the place of `any`.
      return held(ir.name) === ir.inferredType;
    case 'member_access':
      return HELD.has(ir.object) && propertyType(inferType(ir.object), ir.property) === ir.inferredType;
    case 'call':
      // What the table declares, which the matrix holds each function to.
      // One of `SAME_ELEMENTS` has a finer type only when its list is held.
      return true;
    case 'apply':
      // Only the application of a type has a type: `x |> T` answers a T.
      return true;
    case 'let':
    case 'typedef':
    case 'guard':
      return HELD.has(ir.body);
    case 'if':
      return all([ir.then, ir.else]);
    case 'alternative':
      return all(ir.alternatives);
  }
}
