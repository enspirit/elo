import { spend } from './work';
import { Expr } from './ast';
import { IRExpr } from './ir';
import { eloTypeDefs } from './typedefs';

/**
 * What the program itself shows a value to be: a function it wrote, or an
 * object holding some.
 *
 * Elo promises that every expression terminates, and the promise rests on one
 * fact: a function cannot reach itself. A name is not in scope in its own
 * value, so the only way round is to *receive* oneself — through a parameter,
 * a list, a record, the input — and call what was received. What is received
 * has no type, and a type would not help: it chooses an implementation and
 * proves nothing about the value. So this is not a type. It is read off the
 * shape of the program: a lambda is a function, a name bound to one is one, a
 * field of an object written in the program is what was written there, and a
 * choice is one when every side is. Everything else is unknown, and an
 * unknown value is neither called nor handed to a function that calls.
 *
 * Every callee is therefore one of the lambdas of the program, each written
 * before the call that reaches it, which is an order calls only go down.
 */
export type Known =
  | { fn: true; arity: number; result?: Known; needs?: Needs }
  | { fn: false; fields: Map<string, Known>; param?: Param };

/** The operands a function calls, by position, each with how many operands it gives them. */
export type Needs = ReadonlyMap<number, number>;

/**
 * A parameter, while the function that takes it is being read. Calling it is
 * accepted there and written down, and each call of the function is then held
 * to give a function at that position. Once the function is read it is closed:
 * what it answers may still hold it, and its calls were already checked.
 */
export interface Param { open: boolean; called?: number }

const NEEDS = new WeakMap<object, Needs>();
const NO_FIELDS = new Map<string, Known>();

export function knownParam(param: Param): Known {
  return { fn: false, fields: NO_FIELDS, param };
}

/** The function is read: what it needs of its operands is settled. */
export function closeParams(params: Param[]): Needs | undefined {
  const needs = new Map<number, number>();
  params.forEach((param, index) => {
    param.open = false;
    if (param.called !== undefined) needs.set(index, param.called);
  });
  return needs.size > 0 ? needs : undefined;
}

export function noteNeeds(lambda: object, needs: Needs | undefined): void {
  if (needs !== undefined) NEEDS.set(lambda, needs);
}

function sameNeeds(a: Needs | undefined, b: Needs | undefined): boolean {
  if (a === undefined || b === undefined) return a === b;
  return a.size === b.size && [...a].every(([index, arity]) => b.get(index) === arity);
}

/**
 * Why these operands cannot be given to this function, or null. Where it
 * calls its operand it is given a function that calls none of its own: a
 * function that takes a function is never itself what is handed over to be
 * called, so none can receive itself.
 */
export function refusalToGive(callee: Known | undefined, given: Array<Known | undefined>): string | null {
  if (callee === undefined || !callee.fn || callee.needs === undefined) return null;
  for (const [index, arity] of callee.needs) {
    const refusal = refusalToCall(given[index], `Operand ${index + 1}, which this function calls,`, arity) ??
      refusalToHand(given[index]);
    if (refusal !== null) return refusal;
  }
  return null;
}

/** Why this function cannot be handed to one that calls it, or null. */
export function refusalToHand(known: Known | undefined): string | null {
  return isKnownFunction(known) && known.needs !== undefined
    ? 'A function that takes a function cannot be handed to another one to be called: it could be given itself, and call itself without end.'
    : null;
}

/** A function of the program, and what it answers when that is known too. */
export function knownFunction(arity: number, result: Known | undefined, needs?: Needs): Known {
  return { fn: true, arity, ...(result && { result }), ...(needs && { needs }) };
}

/** An object written in the program, by the fields of it that are known. */
export function knownObject(properties: Array<[string, Known | undefined]>): Known | undefined {
  const fields = new Map<string, Known>();
  for (const [key, value] of properties) {
    if (value !== undefined) fields.set(key, value);
  }
  return fields.size > 0 ? { fn: false, fields } : undefined;
}

/** A field read off an object written in the program. */
export function knownField(object: Known | undefined, property: string): Known | undefined {
  return object !== undefined && !object.fn ? object.fields.get(property) : undefined;
}

/** What a function of the program answers. */
export function knownAnswer(callee: Known | undefined): Known | undefined {
  return callee !== undefined && callee.fn ? callee.result : undefined;
}

export function isKnownFunction(known: Known | undefined): known is Known & { fn: true } {
  return known !== undefined && known.fn;
}

/** What is known on every side of a choice. */
export function knownOnAll(sides: Array<Known | undefined>): Known | undefined {
  let all = sides[0];
  for (let i = 1; i < sides.length && all !== undefined; i++) all = knownOnBoth(all, sides[i]);
  return all;
}

/**
 * What two sides were already found to share. A choice between the same two
 * objects is written as often as the program likes, and each used to compare
 * every field again: uses times fields. A pair is compared once.
 */
const SHARED = new WeakMap<Known, WeakMap<Known, Known | null>>();

function knownOnBoth(a: Known, b: Known | undefined): Known | undefined {
  if (b === undefined) return undefined;
  if (a === b) return a;
  const seen = SHARED.get(a)?.get(b);
  if (seen !== undefined) return seen ?? undefined;
  const shared = sharedBy(a, b);
  let row = SHARED.get(a);
  if (row === undefined) SHARED.set(a, (row = new WeakMap()));
  row.set(b, shared ?? null);
  return shared;
}

function sharedBy(a: Known, b: Known): Known | undefined {
  // What either side answers is read no further: one step, so that nothing
  // here walks a structure the program can make deep.
  // Two functions that take different numbers of operands are not one that
  // a call can be written on.
  if (a.fn && b.fn) return a.arity === b.arity && sameNeeds(a.needs, b.needs) ? knownFunction(a.arity, undefined, a.needs) : undefined;
  if (a.fn || b.fn || a.param || b.param) return undefined;
  // The smaller side is the one read: an object is as large as it was written,
  // so the work is bounded by what the program wrote on that side.
  const [few, many] = a.fields.size <= b.fields.size ? [a.fields, b.fields] : [b.fields, a.fields];
  // What every field of one side shares is that side: a chain of choices then
  // compares the same pair again, instead of a new copy of it at each link.
  const fields = new Map<string, Known>();
  const smaller = a.fields.size <= b.fields.size ? a : b;
  let same = true;
  spend(few.size);
  for (const [key, value] of few) {
    const other = many.get(key);
    if (other !== undefined && value.fn && other.fn && value.arity === other.arity && sameNeeds(value.needs, other.needs)) {
      if (value.result !== undefined) same = false;
      fields.set(key, value.result === undefined ? value : knownFunction(value.arity, undefined, value.needs));
    } else same = false;
  }
  if (same) return smaller;
  return fields.size > 0 ? { fn: false, fields } : undefined;
}

/**
 * What a node is known to be, from what its operands were recorded as and
 * what the names in scope are bound to. The rule is written here once: the
 * transform asks it of the node it has just built, and the checker of the
 * node it has just read, which is the same node before its rewriting. One
 * step per node: nothing here walks.
 *
 * A new node kind through which a function may flow is a case here.
 */
export function knownOf<N extends Expr | IRExpr>(
  node: N,
  recorded: (operand: N) => Known | undefined,
  bound: (name: string) => Known | undefined
): Known | undefined {
  const of = recorded as (operand: Expr | IRExpr) => Known | undefined;
  const at: Expr | IRExpr = node;
  switch (at.type) {
    case 'lambda':
      {
      // A parameter it answers was closed with it, and is nothing a caller can use.
      const answer = of(at.body);
      return knownFunction(at.params.length, answer?.fn === false && answer.param ? undefined : answer, NEEDS.get(at));
    }
    case 'variable':
      return bound(at.name);
    case 'object':
    case 'object_literal':
      return knownObject(at.properties.map((property): [string, Known | undefined] => [property.key, of(property.value)]));
    case 'member_access':
      return knownField(of(at.object), at.property);
    case 'apply':
      return knownAnswer(of(at.fn));
    case 'function_call':
      // `mk(1)` on a name bound to a function of the program is that
      // function's answer; the transform makes an application of it.
      return knownAnswer(bound(at.name));
    case 'let':
    case 'typedef':
    case 'guard':
      return of(at.body);
    case 'if':
      return knownOnAll([of(at.then), of(at.else)]);
    default:
      return undefined;
  }
}

/**
 * Why this value is not called, or null: it is not a function of the
 * program, or it is given a number of operands it does not take. The
 * transform throws it and the checker reports it.
 */
export function refusalToCall(known: Known | undefined, what: string, given: number): string | null {
  if (known !== undefined && !known.fn && known.param?.open) {
    const called = (known.param.called ??= given);
    return miscounted(what, { fn: true, arity: called }, given);
  }
  return isKnownFunction(known) ? miscounted(what, known, given) : unknownFunction(what);
}

/**
 * How many operands a standard function gives the function it calls. Every
 * callee is known, so a function given another number than it takes is
 * refused when compiling: JavaScript answered, Ruby and Python raised.
 */
export const GIVEN: Readonly<Record<string, number>> = {
  map: 1, filter: 1, any: 1, all: 1, find: 1, sortBy: 1, reduce: 2, assertFails: 0,
};

/** The refusal of a function given a number of operands it does not take, or null. */
export function miscounted(what: string, known: Known & { fn: true }, given: number): string | null {
  if (known.arity === given) return null;
  const operands = (count: number) => `${count} operand${count === 1 ? '' : 's'}`;
  return `${what} takes ${operands(known.arity)} and is given ${given}`;
}

/** The refusal, the same words wherever it is raised. */
export function unknownFunction(what: string): string {
  return (
    `${what} cannot be called as a function: only a function written in the program ` +
    'is called, which is a lambda, a name bound to one, or a field of an object written ' +
    'in the program. A value received through a parameter, a list or the input is not, ' +
    'because a function that receives itself could call itself without end.'
  );
}

/**
 * The standard functions whose `fn` operand is a path. A path is typed as a
 * function and is a list of segments: `fetch` and `patch` walk it, and call
 * nothing.
 */
export const PATH_FUNCTIONS: readonly string[] = ['fetch', 'patch'];

/**
 * Whether `sortBy` was handed a path written in place, `sortBy(xs, .price)`:
 * each target orders by what `fetch` reads there, and calls nothing.
 */
export function isSortPath(name: string, operand: { type: string }): boolean {
  return name === 'sortBy' && operand.type === 'datapath';
}

const CALLED_OPERANDS = new Map<string, number[]>();
for (const name of eloTypeDefs.functionNames()) {
  if (PATH_FUNCTIONS.includes(name)) continue;
  for (const signature of eloTypeDefs.signaturesOf(name)) {
    signature.forEach((type, index) => {
      if (type.kind !== 'fn') return;
      if (!(name in GIVEN)) throw new Error(`known.ts: how many operands does ${name} give the function it calls?`);
      const key = `${name}/${signature.length}`;
      const called = CALLED_OPERANDS.get(key) ?? [];
      if (!called.includes(index)) called.push(index);
      CALLED_OPERANDS.set(key, called);
    });
  }
}
const STANDARD_FUNCTIONS = new Set(eloTypeDefs.functionNames());

/** The operands that a standard function calls, when given that many. */
export function calledOperands(name: string, arity: number): readonly number[] {
  return CALLED_OPERANDS.get(`${name}/${arity}`) ?? [];
}

export function isStandardFunction(name: string): boolean {
  return STANDARD_FUNCTIONS.has(name);
}
