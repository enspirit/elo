import { DEFAULT_LIMITS, Limits, limitsOf, raise } from './limits';
import { Work, spend } from './work';
import { Expr, FunctionCall, SourceLocation, TypeExpr, locate } from './ast';
import { eloTypeDefs } from './typedefs';

/**
 * The type of every function of a program, inferred: what it takes that it
 * calls, and what it answers.
 *
 * Elo promises that every expression terminates. A name is not in scope in
 * its own value, so a function cannot name itself: it can only *receive*
 * itself, through a parameter, a record, a list or the input, and call what it
 * received. Simple function types are what makes that impossible to write. A
 * function that calls its operand takes a function of some type, and it would
 * have to be of that type itself to be given to itself: a type that holds
 * itself, which is not one. Every program that has a type terminates.
 *
 * Only functions, and the records that hold some, have a type here. All the
 * rest is `Any`: a number, a list, the input, what a list or the library
 * answers. Two rules hold the promise, and neither may be relaxed:
 *
 *  - **`Any` is never called**, nor given where a function is taken;
 *  - **anything may be given where `Any` is taken**, and is `Any` from then on.
 *
 * So this says nothing of a value that a type could be wrong about (`types.ts`
 * is about those, chooses implementations, and proves nothing). It is read off
 * the shape of the program: a function has the type of the lambda it was
 * written as, and what is not followed back to a lambda is `Any`.
 *
 * It is written once. `transform` refuses what this refuses, and `typecheck`
 * reports it. A new node kind through which a function may flow is a case of
 * `read`; one that is not is `Any`, which is always right.
 *
 * What a program costs when it runs is another matter: a type says that it
 * ends, not when. `maxRunDepth` bounds how deep its functions call each other.
 */
type FnType = AnyType | FunctionType | RecordType | Variable;

interface AnyType { kind: 'any' }

interface FunctionType {
  kind: 'fn';
  params: FnType[];
  result: FnType;
  /** Whether a variable may stand in it: one that has none is never copied nor searched. */
  open: boolean;
  /** Whether a choice stands in it that is not made yet: see `settle`. */
  pending: boolean;
}

/** A record written in the program. Its fields are typed when they are read: it may hold hundreds. */
interface RecordType {
  kind: 'record';
  names: ReadonlySet<string>;
  field(name: string): FnType;
  open: boolean;
  pending: boolean;
  /**
   * Whether it was written outside every function. No parameter is in scope
   * there, and a `let` name is typed afresh at each mention, so no variable of
   * a field stands in another field or anywhere else: a choice between two
   * such records may wait until a field is read, whatever was copied before.
   */
  apart: boolean;
}

/**
 * A type not known yet: that of a parameter, or of what one answers. A
 * parameter whose fields are read keeps what is asked of each.
 */
interface Variable {
  kind: 'variable';
  is?: FnType;
  /** How deep in `let` values it was made: `let` types afresh what was made in its value. */
  level: number;
  fields?: Map<string, FnType>;
}

const ANY: AnyType = { kind: 'any' };

function openIn(type: FnType): boolean {
  return type.kind === 'variable' || (type.kind !== 'any' && type.open);
}

function pendingIn(type: FnType): boolean {
  return (type.kind === 'fn' || type.kind === 'record') && type.pending;
}

function functionType(params: FnType[], result: FnType): FunctionType {
  return {
    kind: 'fn', params, result,
    open: openIn(result) || params.some(openIn),
    pending: pendingIn(result) || params.some(pendingIn),
  };
}

function recordType(
  names: ReadonlySet<string>, { open, pending, apart }: Pick<RecordType, 'open' | 'pending' | 'apart'>, read: (name: string) => FnType
): RecordType {
  const fields = new Map<string, FnType>();
  return {
    kind: 'record',
    names,
    open,
    pending,
    apart,
    field(name) {
      if (!names.has(name)) return ANY;
      let type = fields.get(name);
      if (type === undefined) {
        spend();
        fields.set(name, (type = read(name)));
      }
      return type;
    },
  };
}

/**
 * The names two records share, found once for two sets of names: a chain of
 * choices between the same records asks it at every link.
 */
const SHARED = new WeakMap<ReadonlySet<string>, WeakMap<ReadonlySet<string>, ReadonlySet<string>>>();

function namesOfBoth(a: ReadonlySet<string>, b: ReadonlySet<string>): ReadonlySet<string> {
  if (a === b) return a;
  const before = SHARED.get(a)?.get(b);
  if (before !== undefined) return before;
  const [few, many] = a.size <= b.size ? [a, b] : [b, a];
  spend(few.size);
  const shared = [...few].filter((name) => many.has(name));
  const both = shared.length === few.size ? few : new Set(shared);
  let row = SHARED.get(a);
  if (row === undefined) SHARED.set(a, (row = new WeakMap()));
  row.set(b, both);
  return both;
}

function settled(type: FnType): FnType {
  while (type.kind === 'variable' && type.is !== undefined) type = type.is;
  return type;
}

/** Why two types do not fit, which the caller words with what it was reading. */
class Unfit extends Error {}

/** The one that is not a mismatch of two types: there is no type to write. */
const ITSELF = 'gives a function to itself, which could then call itself without end';

/**
 * The steps the walks of the types may take, whatever the program and per
 * visit it is allowed. A type that names the one before twice is as large as
 * two to the number of names, and it is walked inside one node.
 */
const TYPE_STEPS = 100_000;
const TYPE_STEPS_PER_VISIT = 16;

class Inference {
  private deep = 0;

  constructor(private readonly maxDepth: number, private readonly work: Work) {}

  /** Every walk of a type goes through here: counted, and no deeper than a program nests. */
  private walk<T>(step: () => T): T {
    this.work.step(TYPE_STEPS, TYPE_STEPS_PER_VISIT);
    if (++this.deep > this.maxDepth) {
      throw new Error(`The types of the functions of this program are nested more than ${this.maxDepth} deep: ${raise('maxDepth')}`);
    }
    try {
      return step();
    } finally {
      this.deep--;
    }
  }

  /**
   * Whether `variable` stands in `type`, which would make it hold itself. What
   * is not generic in the one is not in the other from here on.
   */
  private holds(type: FnType, variable: Variable, seen: Set<FnType>): boolean {
    type = settled(type);
    if (type === variable) return true;
    if (!openIn(type) || seen.has(type)) return false;
    seen.add(type);
    const parts: FnType[] = [];
    if (type.kind === 'variable') {
      type.level = Math.min(type.level, variable.level);
      if (type.fields !== undefined) parts.push(...type.fields.values());
    } else if (type.kind === 'fn') parts.push(...type.params, type.result);
    else if (type.kind === 'record') for (const name of type.names) parts.push(type.field(name));
    let found = false;
    // Every part is read, found or not: the levels are settled on the way.
    for (const part of parts) if (this.walk(() => this.holds(part, variable, seen))) found = true;
    return found;
  }

  private bind(variable: Variable, type: FnType, isGiven: boolean): void {
    type = settled(type);
    if (type === variable) return;
    let is = type;
    if (this.holds(type, variable, new Set())) {
      // A record that holds what is read of it is data, and data has a type:
      // `Any`. A function that holds itself has none.
      if (type.kind === 'fn') throw new Unfit(ITSELF);
      is = ANY;
    }
    variable.is = is;
    // What was asked of its fields is asked of what it turns out to be.
    for (const [name, asked] of variable.fields ?? []) this.fit(this.field(is, name), asked);
    // Anything may be given where data is taken. Where the variable is what is
    // given, it is data now, and what takes it may want a function of it.
    if (is !== type && isGiven) this.fit(is, type);
  }

  /** The type of a field. Of a parameter, it is asked for; of a function, a list or a number there is none. */
  field(of: FnType, name: string): FnType {
    of = settled(of);
    if (of.kind === 'record') return of.field(name);
    if (of.kind !== 'variable') return ANY;
    of.fields ??= new Map();
    let type = of.fields.get(name);
    if (type === undefined) of.fields.set(name, (type = { kind: 'variable', level: of.level }));
    return type;
  }

  /** Refuses `given` where `taken` is expected. */
  fit(given: FnType, taken: FnType): void {
    this.fitOnce(given, taken, new Map());
  }

  private fitOnce(given: FnType, taken: FnType, done: Map<FnType, Set<FnType>>): void {
    given = settled(given);
    taken = settled(taken);
    // The rule that makes data of anything: from here on it is never called.
    if (given === taken || taken.kind === 'any') return;
    let against = done.get(given);
    if (against?.has(taken)) return;
    if (against === undefined) done.set(given, (against = new Set()));
    against.add(taken);
    const from = given;
    const to = taken;
    this.walk(() => {
      if (to.kind === 'variable') return this.bind(to, from, false);
      if (from.kind === 'variable') return this.bind(from, to, true);
      if (from.kind === 'fn' && to.kind === 'fn') {
        if (from.params.length !== to.params.length) throw new Unfit('');
        from.params.forEach((param, index) => this.fitOnce(to.params[index], param, done));
        return this.fitOnce(from.result, to.result, done);
      }
      if (to.kind === 'record') {
        for (const name of to.names) this.fitOnce(this.field(from, name), to.field(name), done);
        return;
      }
      throw new Unfit('');
    });
  }

  /**
   * The type of a choice: what holds of both sides. A side that is a parameter
   * is `Any`: which function it is given says nothing of the other side.
   *
   * Two functions are one function, so they take the same: what that asks of
   * their parameters stays asked. A choice between records is made field by
   * field when one is read, or by `settle`.
   */
  either(one: FnType, other: FnType): FnType {
    const a = settled(one);
    const b = settled(other);
    if (a === b) return a;
    if (a.kind === 'fn' && b.kind === 'fn') {
      if (a.params.length !== b.params.length) return ANY;
      return this.walk(() => {
        try {
          a.params.forEach((param, index) => {
            this.fit(param, b.params[index]);
            this.fit(b.params[index], param);
          });
        } catch (error) {
          // Not `Any`: half of what was asked has been noted, and forgetting
          // the other half is how a program came to call what it was given.
          if (error instanceof Unfit) throw new Error(DISAGREE);
          throw error;
        }
        const result = this.either(a.result, b.result);
        return result === settled(a.result) ? a : functionType(a.params, result);
      });
    }
    if (a.kind === 'record' && b.kind === 'record') {
      const open = a.open || b.open;
      const apart = a.apart && b.apart;
      return recordType(namesOfBoth(a.names, b.names), { open, pending: open && !apart, apart }, (name) =>
        this.walk(() => this.either(a.field(name), b.field(name))));
    }
    return ANY;
  }

  /**
   * Makes every choice that stands in a type. Making one notes something about
   * the variables of its sides, so it is done before they are copied: a copy
   * would be of a variable of which nothing is known yet.
   */
  settle(type: FnType): void {
    type = settled(type);
    if ((type.kind !== 'fn' && type.kind !== 'record') || !type.pending) return;
    type.pending = false;
    // What stands in a record written outside every function is settled when it is read.
    const parts = type.kind === 'fn' ? [...type.params, type.result] : [...type.names].map((name) => (type as RecordType).field(name));
    for (const part of parts) this.walk(() => this.settle(part));
  }

  /** What a host gives to the function a program answers is data: nothing of it is called. */
  answered(type: FnType): void {
    let answer = settled(type);
    for (; answer.kind === 'fn'; answer = settled(answer.result)) {
      for (const [index, param] of answer.params.entries()) {
        const words = showFunctionType(param);
        try {
          this.fit(ANY, param);
        } catch (error) {
          if (!(error instanceof Unfit)) throw error;
          throw new Error(
            `Operand ${index + 1} of the function this program answers has to be ${words}, and is given by the host: ` +
            'it is not known to be a function of the program, so it is not called.'
          );
        }
      }
    }
  }

  /** The type of a name bound by `let`, afresh: what was made in its value is made again. */
  afresh(type: FnType, bound: number, level: number, made: Map<FnType, FnType> = new Map()): FnType {
    type = settled(type);
    if (!openIn(type)) return type;
    const before = made.get(type);
    if (before !== undefined) return before;
    this.settle(type);
    const again = (part: FnType) => this.walk(() => this.afresh(part, bound, level, made));
    if (type.kind === 'variable') {
      if (type.level <= bound) return type;
      const variable: Variable = { kind: 'variable', level };
      made.set(type, variable);
      if (type.fields !== undefined) {
        variable.fields = new Map();
        for (const [name, asked] of type.fields) variable.fields.set(name, again(asked));
      }
      return variable;
    }
    const of = type;
    let copy: FnType = ANY;
    if (of.kind === 'fn') copy = functionType(of.params.map(again), again(of.result));
    else if (of.kind === 'record') copy = recordType(of.names, of, (name) => again(of.field(name)));
    made.set(of, copy);
    return copy;
  }

  /** What a call answers. `refuse` words why it is not one. */
  call(callee: FnType, given: FnType[], level: number, what: string): FnType {
    let fn = settled(callee);
    if (fn.kind === 'variable') {
      // A parameter that is called is a function that takes what it is given here.
      const params = given.map((): FnType => ({ kind: 'variable', level }));
      const taken = functionType(params, { kind: 'variable', level });
      try {
        this.bind(fn, taken, true);
      } catch (error) {
        if (!(error instanceof Unfit)) throw error;
        throw new Error(error.message === ITSELF ? `${what} ${ITSELF}` : `${what} is called, and so is a field read of it: a function has no fields`);
      }
      fn = taken;
    }
    if (fn.kind !== 'fn') throw new Error(unknownFunction(what));
    if (fn.params.length !== given.length) throw new Error(`${what} ${miscounted(fn.params.length, given.length)}`);
    for (const [index, param] of fn.params.entries()) this.give(given[index], param, `Operand ${index + 1} of ${what === UNNAMED ? 'this function' : what}`);
    return fn.result;
  }

  /** `fit`, with a refusal that says what was given and what was expected. */
  give(given: FnType, taken: FnType, what: string): void {
    const from = settled(given);
    const to = settled(taken);
    if (from.kind === 'fn' && to.kind === 'fn' && from.params.length !== to.params.length) {
      throw new Error(`${what} ${miscounted(from.params.length, to.params.length)}`);
    }
    // Written before the attempt, which settles both, and only where a
    // function is at stake.
    const words = to.kind === 'any' || (to.kind === 'variable' && to.fields === undefined)
      ? undefined
      : `has to be ${showFunctionType(to)}, and is ${showFunctionType(from)}`;
    try {
      this.fit(from, to);
    } catch (error) {
      if (!(error instanceof Unfit)) throw error;
      if (words === undefined || error.message === ITSELF) throw new Error(`${what} ${ITSELF}`);
      throw new Error(
        `${what} ${words}. What is 'Any' is not known to be a function of the program, so it is not called: ` +
        'a function that received itself could call itself without end.'
      );
    }
  }
}

const DISAGREE = "The branches of an 'if' are functions that do not take the same operands";

/** What a callee without a name is called in a refusal. */
const UNNAMED = 'This value';

function miscounted(takes: number, given: number): string {
  return `takes ${takes} operand${takes === 1 ? '' : 's'} and is given ${given}`;
}

function unknownFunction(what: string): string {
  return (
    `${what} cannot be called as a function: only a function written in the program is called, ` +
    'which is a lambda, a name or a parameter that holds one, or a field of a record that holds one. ' +
    'What is read from a list or from the input is not known to be one, and a function that ' +
    'received itself could call itself without end.'
  );
}

/** How many characters of a type a message writes. A type is as large as the program makes it. */
const MAX_SHOWN = 160;

/** A type as text: `(Any ~> Any)`, a letter for what may be anything. */
export function showFunctionType(type: FnType): string {
  const letters = new Map<FnType, string>();
  let length = 0;
  const say = (text: string) => {
    length += text.length;
    return text;
  };
  const show = (each: FnType, depth: number): string => {
    each = settled(each);
    if (each.kind === 'any') return say('Any');
    if (length > MAX_SHOWN || depth > 8) return say('…');
    if (each.kind === 'fn') return `${say('(')}${each.params.map((param) => show(param, depth + 1)).join(', ')} ~> ${show(each.result, depth + 1)})`;
    const fields: Iterable<[string, FnType]> | undefined = each.kind === 'record' ? fieldsOf(each) : each.fields;
    if (fields !== undefined) {
      const shown: string[] = [];
      for (const [name, field] of fields) {
        if (length > MAX_SHOWN) {
          shown.push(say('…'));
          break;
        }
        shown.push(`${say(name.slice(0, MAX_SHOWN))}: ${show(field, depth + 1)}`);
      }
      return `{${shown.join(', ')}}`;
    }
    let letter = letters.get(each);
    if (letter === undefined) letters.set(each, (letter = letters.size < 26 ? String.fromCharCode(97 + letters.size) : `t${letters.size}`));
    return say(letter);
  };
  return show(type, 0);
}

function* fieldsOf(record: RecordType): Iterable<[string, FnType]> {
  for (const name of record.names) yield [name, record.field(name)];
}

/**
 * How many operands a standard function gives the function it calls. What it
 * gives is `Any`, and so is what it is answered: an element of a list, or the
 * accumulator of a `reduce`, is not a function that can be called.
 */
export const GIVEN: Readonly<Record<string, number>> = {
  map: 1, filter: 1, any: 1, all: 1, find: 1, sortBy: 1, reduce: 2, assertFails: 0,
};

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
      if (!(name in GIVEN)) throw new Error(`functions.ts: how many operands does ${name} give the function it calls?`);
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

const TAKEN = new Map(Object.entries(GIVEN).map(([name, count]) => [name, functionType(Array(count).fill(ANY), ANY)]));

/** What is bound to a name. */
interface Bound {
  name: string;
  type: FnType;
  /** For a `let`: the level its type is made afresh above. */
  above?: number;
  /** Whether `name(…)` is a call of it even where the library has a function of that name. */
  called: boolean;
  outer: Names;
}
type Names = Bound | undefined;

function lookup(names: Names, name: string): Names {
  while (names !== undefined && names.name !== name) names = names.outer;
  return names;
}

export interface FunctionsOptions {
  limits?: Partial<Limits>;
  maxDepth?: number;
  /** Told of each refusal, which is thrown when this is absent. */
  report?: (message: string, loc: SourceLocation | undefined) => void;
}

/** What the program was found to call. */
export interface Functions {
  /** The type of the program itself. */
  type: FnType;
  /** Whether `f(…)` calls a function of the program, and not one of the library. */
  calls(call: FunctionCall): boolean;
  /** Whether a node is a function the program wrote. */
  isFunction(node: Expr): boolean;
}

/** Reads the type of every function of a program, and refuses what has none. */
export function readFunctions(program: Expr, options: FunctionsOptions = {}): Functions {
  const reader = new Reader(options);
  const type = reader.program(program);
  return {
    type,
    calls: (call) => reader.called.get(call) === true,
    isFunction: (node) => {
      const read = reader.types.get(node);
      return read !== undefined && settled(read).kind === 'fn';
    },
  };
}

class Reader {
  readonly called = new Map<FunctionCall, boolean>();
  readonly types = new Map<Expr, FnType>();
  private readonly limits: Limits;
  private readonly maxDepth: number;
  private readonly work: Work;
  private readonly infer: Inference;
  /** How many functions the node being read stands in. */
  private functionsAround = 0;

  constructor(private readonly options: FunctionsOptions) {
    this.limits = options.limits === undefined ? DEFAULT_LIMITS : limitsOf(options.limits);
    this.maxDepth = options.maxDepth ?? this.limits.maxDepth;
    this.work = new Work('the types of its functions', this.limits.maxWorkPerNode);
    this.infer = new Inference(this.maxDepth, this.work);
  }

  program(program: Expr): FnType {
    const type = this.read(program, undefined, 0, 0);
    this.attempt(program, () => {
      this.infer.settle(type);
      this.infer.answered(type);
      return ANY;
    });
    return type;
  }

  /** The type of a node. `level` counts the `let` values around it, `depth` the nodes. */
  read(expr: Expr, names: Names, level: number, depth: number): FnType {
    this.work.visit(expr);
    if (depth > this.maxDepth) {
      this.tooDeep(expr.loc);
      return ANY;
    }
    const type = this.typeOf(expr, names, level, depth + 1);
    this.types.set(expr, type);
    return type;
  }

  /** What is this deep is not read, and what is not read is refused: nobody looked at its calls. */
  private tooDeep(loc: SourceLocation | undefined): void {
    const refusal = `Maximum expression depth exceeded (${this.maxDepth}): ${raise('maxDepth')}`;
    if (this.options.report === undefined) throw locate(new Error(refusal), loc);
    this.options.report(refusal, loc);
  }

  /** Runs what may be refused: thrown where it happened, or told, and the answer is `Any`. */
  private attempt(expr: Expr, step: () => FnType): FnType {
    try {
      return step();
    } catch (error) {
      if (this.options.report === undefined || !(error instanceof Error)) throw locate(error, expr.loc);
      this.options.report(error.message, expr.loc);
      return ANY;
    }
  }

  private typeOf(expr: Expr, names: Names, level: number, depth: number): FnType {
    const read = (node: Expr, within: Names = names) => this.read(node, within, level, depth);
    switch (expr.type) {
      case 'variable': {
        const bound = lookup(names, expr.name);
        return bound === undefined ? ANY : this.typeOfName(bound, level);
      }

      case 'lambda': {
        const params = expr.params.map((): FnType => ({ kind: 'variable', level }));
        let within = names;
        expr.params.forEach((name, index) => {
          within = { name, type: params[index], called: false, outer: within };
        });
        this.functionsAround++;
        const result = read(expr.body, within);
        this.functionsAround--;
        return functionType(params, result);
      }

      case 'apply': {
        const callee = read(expr.fn);
        const given = expr.args.map((arg) => read(arg));
        const what = expr.fn.type === 'variable' ? `'${expr.fn.name}'` : UNNAMED;
        return this.attempt(expr, () => this.infer.call(callee, given, level, what));
      }

      case 'function_call':
        return this.typeOfCall(expr, expr.args.map((arg) => read(arg)), names, level);

      case 'let': {
        let within = names;
        for (const binding of expr.bindings) {
          const type = this.read(binding.value, within, level + 1, depth);
          this.attempt(binding.value, () => {
            this.infer.settle(type);
            return ANY;
          });
          within = { name: binding.name, type, above: level, called: settled(type).kind === 'fn', outer: within };
        }
        return read(expr.body, within);
      }

      case 'if': {
        read(expr.condition);
        const then = read(expr.then);
        const otherwise = read(expr.else);
        return this.attempt(expr, () => this.infer.either(then, otherwise));
      }

      case 'object': {
        const types = new Map(expr.properties.map((property) => [property.key, read(property.value)]));
        const holding = [...types].filter(([, type]) => settled(type).kind !== 'any');
        if (holding.length === 0) return recordType(new Set(types.keys()), { open: false, pending: false, apart: true }, () => ANY);
        const apart = this.functionsAround === 0;
        return recordType(new Set(types.keys()), {
          open: holding.some(([, type]) => openIn(type)),
          pending: !apart && holding.some(([, type]) => pendingIn(type)),
          apart,
        }, (name) => types.get(name) ?? ANY);
      }

      case 'member_access':
        return this.typeOfField(expr, names, level, depth);

      case 'typedef': {
        let within = names;
        for (const definition of expr.definitions) {
          this.readType(definition.typeExpr, within, level, depth);
          // The name of a type takes any value, and answers it as data.
          within = { name: definition.name, type: TYPE_NAME, called: true, outer: within };
        }
        return read(expr.body, within);
      }

      case 'guard':
        for (const constraint of expr.constraints) read(constraint.condition);
        return read(expr.body);

      case 'binary':
        read(expr.left);
        read(expr.right);
        return ANY;

      case 'unary':
        read(expr.operand);
        return ANY;

      case 'array':
        for (const element of expr.elements) read(element);
        return ANY;

      case 'alternative':
        for (const alternative of expr.alternatives) read(alternative);
        return ANY;

      case 'literal':
      case 'string':
      case 'null':
      case 'date':
      case 'datetime':
      case 'duration':
      case 'temporal_keyword':
      case 'datapath':
        return ANY;
    }
  }

  private typeOfName(bound: Bound, level: number): FnType {
    return bound.above === undefined ? bound.type : this.infer.afresh(bound.type, bound.above, level);
  }

  /** `o.a.b`: only the field that is read is made afresh, whatever else the record holds. */
  private typeOfField(expr: Expr & { type: 'member_access' }, names: Names, level: number, depth: number): FnType {
    const path: string[] = [];
    let object: Expr = expr;
    while (object.type === 'member_access') {
      path.push(object.property);
      if (object !== expr) this.work.visit(object);
      object = object.object;
      depth++;
    }
    const bound = object.type === 'variable' ? lookup(names, object.name) : undefined;
    let type = bound === undefined ? this.read(object, names, level, depth) : bound.type;
    let afresh = bound?.above === undefined;
    if (bound !== undefined) this.work.visit(object);
    return this.attempt(expr, () => {
      for (let name = path.pop(); name !== undefined; name = path.pop()) {
        type = settled(type);
        // What is asked of a parameter is asked of the one this use is of.
        if (!afresh && type.kind === 'variable') {
          type = this.infer.afresh(type, bound!.above!, level);
          afresh = true;
        }
        type = this.infer.field(type, name);
        if (!afresh) this.infer.settle(type);
      }
      return afresh ? type : this.infer.afresh(type, bound!.above!, level);
    });
  }

  private typeOfCall(expr: FunctionCall, given: FnType[], names: Names, level: number): FnType {
    const { name } = expr;
    const bound = lookup(names, name);
    const own = bound !== undefined && (bound.called || !STANDARD_FUNCTIONS.has(name));
    // A tree built by hand may hold one node at two places. What it calls is
    // told by the node, so it has to be the same thing at both.
    if (this.called.has(expr) && this.called.get(expr) !== own) {
      throw new Error(`One node calls '${name}' of the program at one place and of the library at another`);
    }
    this.called.set(expr, own);
    return this.attempt(expr, () => {
      if (own) return this.infer.call(this.typeOfName(bound, level), given, level, `'${name}'`);
      for (const index of calledOperands(name, given.length)) {
        if (isSortPath(name, expr.args[index])) continue;
        const what = `Operand ${index + 1} of ${name}()`;
        if (settled(given[index]).kind === 'any') throw new Error(unknownFunction(what));
        this.infer.give(given[index], TAKEN.get(name)!, what);
      }
      return ANY;
    });
  }

  /** The conditions a type is written with are code: what is checked there is data. */
  private readType(typeExpr: TypeExpr, names: Names, level: number, depth: number): void {
    if (depth > this.maxDepth) {
      this.tooDeep(undefined);
      return;
    }
    const within = (each: TypeExpr) => this.readType(each, names, level, depth + 1);
    switch (typeExpr.kind) {
      case 'type_ref':
        return;
      case 'type_schema':
        for (const property of typeExpr.properties) within(property.typeExpr);
        if (typeof typeExpr.extras === 'object') within(typeExpr.extras);
        return;
      case 'subtype_constraint': {
        within(typeExpr.baseType);
        const held: Names = { name: typeExpr.variable, type: ANY, called: false, outer: names };
        for (const constraint of typeExpr.constraints) this.read(constraint.condition, held, level, depth + 1);
        return;
      }
      case 'array_type':
        return within(typeExpr.elementType);
      case 'union_type':
        for (const member of typeExpr.types) within(member);
    }
  }
}

const TYPE_NAME = functionType([ANY], ANY);
