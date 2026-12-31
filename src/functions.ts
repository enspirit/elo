import { DEFAULT_LIMITS, Limits, limitsOf, raise } from './limits';
import { Work, spend } from './work';
import { Scope } from './scope';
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
 * Only functions, and the records and lists that hold some, have a type here.
 * All the rest is `Any`: a number, the input, what most of the library
 * answers. A list has one type for all its elements, so its functions take the
 * same; the library hands them on where it calls a function with an element
 * (`typeOfList`), and nowhere else. Two rules hold the promise, and neither may be relaxed:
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
type FnType = AnyType | FunctionType | RecordType | ListType | Variable;

interface AnyType { kind: 'any' }

interface FunctionType {
  kind: 'fn';
  params: FnType[];
  result: FnType;
  /** Whether a variable may stand in it: one that has none is never copied nor searched. */
  open: boolean;
}

/**
 * A record written in the program, by the fields that hold a function and that
 * the program reads somewhere. Every other field is `Any`, and so is a record
 * that has none of these: a function in a field nobody reads is never called
 * from there, and a record may hold hundreds.
 */
interface RecordType {
  kind: 'record';
  fields: ReadonlyMap<string, FnType>;
  open: boolean;
}

/** A list whose elements all are of one type that holds a function. Any other list is `Any`. */
interface ListType {
  kind: 'list';
  element: FnType;
  open: boolean;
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

function functionType(params: FnType[], result: FnType): FunctionType {
  return { kind: 'fn', params, result, open: openIn(result) || params.some(openIn) };
}

function recordType(fields: Iterable<[string, FnType]>): FnType {
  const holding = new Map<string, FnType>();
  let open = false;
  for (const [name, type] of fields) {
    if (settled(type).kind === 'any') continue;
    holding.set(name, type);
    open ||= openIn(type);
  }
  return holding.size === 0 ? ANY : { kind: 'record', fields: holding, open };
}

function listType(element: FnType): FnType {
  return settled(element).kind === 'any' ? ANY : { kind: 'list', element, open: openIn(element) };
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
    else if (type.kind === 'record') parts.push(...type.fields.values());
    else if (type.kind === 'list') parts.push(type.element);
    let found = false;
    // Every part is read, found or not: the levels are settled on the way.
    for (const part of parts) if (this.walk(() => this.holds(part, variable, seen))) found = true;
    return found;
  }

  private bind(variable: Variable, type: FnType, isGiven: boolean): void {
    type = settled(type);
    if (type === variable) return;
    let is = type;
    if (this.holds(type, variable, new Set()) || this.standsInFieldsOf(variable, type)) {
      // A record or a list that holds what is read of it is data, and data has a type:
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

  /** `x` given where a field of `x` is taken, as in a walk of a tree: each holds the other. */
  private standsInFieldsOf(variable: Variable, type: FnType): boolean {
    if (type.kind !== 'variable' || variable.fields === undefined) return false;
    const seen = new Set<FnType>();
    let found = false;
    for (const field of variable.fields.values()) if (this.holds(field, type, seen)) found = true;
    return found;
  }

  /** The type of a field. Of a parameter, it is asked for; of a function, a list or a number there is none. */
  field(of: FnType, name: string): FnType {
    of = settled(of);
    if (of.kind === 'record') return of.fields.get(name) ?? ANY;
    if (of.kind !== 'variable') return ANY;
    of.fields ??= new Map();
    let type = of.fields.get(name);
    if (type === undefined) of.fields.set(name, (type = { kind: 'variable', level: of.level }));
    return type;
  }

  /** The type of the elements of a list. Of a parameter, it is asked for; what is no list has none. */
  element(of: FnType, level: number): FnType {
    of = settled(of);
    if (of.kind === 'variable') {
      const element: Variable = { kind: 'variable', level };
      try {
        this.bind(of, listType(element), true);
      } catch (error) {
        if (!(error instanceof Unfit)) throw error;
        throw new Error('A parameter is a list here, and a function read from a field of it is called: a list has no fields');
      }
      return element;
    }
    return of.kind === 'list' ? of.element : ANY;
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
        for (const [name, field] of to.fields) this.fitOnce(this.field(from, name), field, done);
        return;
      }
      if (to.kind === 'list') return this.fitOnce(from.kind === 'list' ? from.element : ANY, to.element, done);
      throw new Unfit('');
    });
  }

  /**
   * The type of a choice, or of two elements of a list: what holds of both sides. A side that is a parameter
   * is `Any`: which function it is given says nothing of the other side.
   *
   * Two functions are one function, so they take the same: what that asks of
   * their parameters is asked here and stays asked. Nothing is put off until a
   * field is read: put off, it was lost each time a type was copied meanwhile.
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
      const [few, many] = a.fields.size <= b.fields.size ? [a, b] : [b, a];
      const both: Array<[string, FnType]> = [];
      for (const [name, field] of few.fields) {
        const other = many.fields.get(name);
        if (other !== undefined) both.push([name, this.walk(() => this.either(field, other))]);
      }
      return recordType(both);
    }
    if (a.kind === 'list' && b.kind === 'list') return this.walk(() => listType(this.either(a.element, b.element)));
    return ANY;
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
    else if (of.kind === 'record') copy = recordType([...of.fields].map(([name, field]): [string, FnType] => [name, again(field)]));
    else if (of.kind === 'list') copy = listType(again(of.element));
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

const DISAGREE = "The branches of an 'if', or the elements of a list, are functions that do not take the same operands";

/** What a callee without a name is called in a refusal. */
const UNNAMED = 'This value';

function miscounted(takes: number, given: number): string {
  return `takes ${takes} operand${takes === 1 ? '' : 's'} and is given ${given}`;
}

function unknownFunction(what: string): string {
  return (
    `${what} cannot be called as a function: only a function written in the program is called, ` +
    'which is a lambda, a name or a parameter that holds one, or a field of a record that holds one. ' +
    'What is read from the input, or from a list by its position, is not known to be one, and a function that ' +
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
    if (each.kind === 'list') return `${say('[')}${show(each.element, depth + 1)}]`;
    const fields: Iterable<[string, FnType]> | undefined = each.fields;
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

/**
 * How many operands a standard function gives the function it calls: an element
 * of its first operand, a list, which `reduce` puts after what it was answered
 * before. That one is `Any`, and is not a function that can be called.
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

/** What is bound to a name. */
interface Bound {
  type: FnType;
  /** For a `let`: the level its type is made afresh above. */
  above?: number;
  /** Whether `name(…)` is a call of it even where the library has a function of that name. */
  called: boolean;
}
/**
 * The names around a node. A binding is added to the scope of its `let` once
 * its value is read, and nothing is read later than where it stands: so one
 * scope is enough for all of them, and a name bound again replaces the first.
 */
type Names = Scope<Bound>;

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
  /** How many functions, each the answer of the one before, the program answers for certain. */
  answered: number;
}

/** Reads the type of every function of a program, and refuses what has none. */
export function readFunctions(program: Expr, options: FunctionsOptions = {}): Functions {
  const reader = new Reader(options);
  const type = reader.program(program);
  return {
    type,
    calls: (call) => reader.called.get(call) === true,
    answered: answeredBy(type),
  };
}

function answeredBy(type: FnType): number {
  let count = 0;
  for (type = settled(type); type.kind === 'fn'; type = settled(type.result)) count++;
  return count;
}

/** The names the program reads as a field, anywhere. */
function fieldsRead(program: Expr): ReadonlySet<string> {
  const names = new Set<string>();
  const seen = new Set<object>();
  const todo: unknown[] = [program];
  while (todo.length > 0) {
    const node = todo.pop();
    if (typeof node !== 'object' || node === null || seen.has(node)) continue;
    seen.add(node);
    if ((node as Expr).type === 'member_access') names.add((node as { property: string }).property);
    for (const part of Object.values(node)) todo.push(part);
  }
  return names;
}

class Reader {
  readonly called = new Map<FunctionCall, boolean>();
  private readonly limits: Limits;
  private readonly maxDepth: number;
  private readonly work: Work;
  private readonly infer: Inference;
  private fields: ReadonlySet<string> = new Set();

  constructor(private readonly options: FunctionsOptions) {
    this.limits = options.limits === undefined ? DEFAULT_LIMITS : limitsOf(options.limits);
    this.maxDepth = options.maxDepth ?? this.limits.maxDepth;
    this.work = new Work('the types of its functions', this.limits.maxWorkPerNode);
    this.infer = new Inference(this.maxDepth, this.work);
  }

  program(program: Expr): FnType {
    this.fields = fieldsRead(program);
    const type = this.read(program, new Scope(), 0, 0);
    this.attempt(program, () => {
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
        const bound = names.get(expr.name);
        return bound === undefined ? ANY : this.typeOfName(bound, level);
      }

      case 'lambda': {
        const params = expr.params.map((): FnType => ({ kind: 'variable', level }));
        const within: Names = new Scope(names);
        expr.params.forEach((name, index) => {
          within.set(name, { type: params[index], called: false });
        });
        return functionType(params, read(expr.body, within));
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
        const within: Names = new Scope(names);
        for (const binding of expr.bindings) {
          const type = this.read(binding.value, within, level + 1, depth);
          within.set(binding.name, { type, above: level, called: settled(type).kind === 'fn' });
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
        return recordType([...types].filter(([name]) => this.fields.has(name)));
      }

      case 'member_access':
        return this.typeOfField(expr, names, level, depth);

      case 'typedef': {
        const within: Names = new Scope(names);
        for (const definition of expr.definitions) {
          this.readType(definition.typeExpr, within, level, depth);
          // The name of a type takes any value, and answers it as data.
          within.set(definition.name, { type: TYPE_NAME, called: true });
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

      case 'array': {
        const types = expr.elements.map((element) => read(element));
        if (types.length === 0) return ANY;
        return this.attempt(expr, () => listType(types.reduce((all, type) => this.infer.either(all, type))));
      }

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
    const bound = object.type === 'variable' ? names.get(object.name) : undefined;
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
      }
      return afresh ? type : this.infer.afresh(type, bound!.above!, level);
    });
  }

  private typeOfCall(expr: FunctionCall, given: FnType[], names: Names, level: number): FnType {
    const { name } = expr;
    const bound = names.get(name);
    const own = bound !== undefined && (bound.called || !STANDARD_FUNCTIONS.has(name));
    const before = this.called.get(expr);
    this.called.set(expr, own);
    return this.attempt(expr, () => {
      // A tree built by hand may hold one node at two places. What it calls is
      // told by the node.
      if (before !== undefined && before !== own) {
        throw new Error(
          `'${name}' is a function of the program at one place and of the library at another, in one ` +
          'node that stands at both: give the function of the program another name.'
        );
      }
      if (own) return this.infer.call(this.typeOfName(bound, level), given, level, `'${name}'`);
      const called = calledOperands(name, given.length);
      return called.length === 0 ? ANY : this.typeOfList(expr, called, given, level);
    });
  }

  /**
   * A call of a standard function that calls one. The elements of the list are
   * handed on as what they are: to the function, and by what answers some of
   * them. `find` may answer null, which is no function either: calling it fails.
   */
  private typeOfList({ name, args }: FunctionCall, called: readonly number[], given: FnType[], level: number): FnType {
    for (const index of called) {
      if (!isSortPath(name, args[index]) && settled(given[index]).kind === 'any') {
        throw new Error(unknownFunction(`Operand ${index + 1} of ${name}()`));
      }
    }
    const count = GIVEN[name];
    const element = count === 0 ? ANY : this.infer.element(given[0], level);
    const result: FnType = name === 'map' ? { kind: 'variable', level } : ANY;
    const taken = functionType(count === 0 ? [] : [...Array(count - 1).fill(ANY), element], result);
    for (const index of called) {
      if (!isSortPath(name, args[index])) this.infer.give(given[index], taken, `Operand ${index + 1} of ${name}()`);
    }
    switch (name) {
      case 'map': return listType(result);
      case 'filter':
      case 'sortBy': return listType(element);
      case 'find': return element;
      default: return ANY;
    }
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
        const held: Names = new Scope(names).set(typeExpr.variable, { type: ANY, called: false });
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
