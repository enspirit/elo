/**
 * The walk from IR to target code, written once.
 *
 * Each target used to walk the IR itself, so the same 21 node kinds were
 * visited in the same order in four files — 677 lines of it — with the
 * target-specific part already factored out into `bindings/*.ts`. What was
 * duplicated was the recursion, which has no target in it.
 *
 * That duplication cost correctness rather than only length: every feature
 * touching emission had to be added four times, and the record shows it was
 * not. The failure kind and label added by 0202 landed on JavaScript alone.
 *
 * So a target is now an {@link Emitter}: flat data and plain functions, one per
 * node kind, each handed its children **already emitted**. No inheritance, no
 * overridable hooks, no base class. A target file stays readable top to bottom
 * and answers "what does Ruby emit for a lambda" in one line.
 *
 * Some cases are handed the node as well, for what the emitted children cannot
 * say: whether the object of a member read was a call (so it needs parens),
 * whether the callee of an apply was a lambda, the element type SQL casts an
 * empty array to, and the Elo type of each branch of an alternative, which
 * COALESCE needs because it takes one type where Elo does not. None of those
 * re-emit anything; they read a flag.
 *
 * Exactly one case re-emits a subexpression of its own: SQL's `member_access`,
 * where a chain `a.b.c` collapses into a single `#>>` read against a json root
 * that is not `ir.object`, so there is no child to pre-emit. It takes `ctx` for
 * that. If that ever becomes ten cases, this abstraction is the wrong one.
 */

import { locate } from '../ast';
import { isHeld } from '../held';
import { ownEntry } from '../lookup';
import { functionsAnswered } from '../transform';
import {
  inferType,
  IRAlternative,
  IRApply,
  IRArrayLiteral,
  IRExpr,
  IRIf,
  IRMemberAccess,
  IRObjectLiteral,
  IRTypeExpr,
} from '../ir';
import { CONDITIONS, kindsOfType, operandKinds, ValueKind } from '../operands';
import { Work } from '../work';
import { DEFAULT_LIMITS, Limits, raise } from '../limits';
import { DEFAULT_TIMEZONE } from './_validate';
import { NameScope } from '../scope';
import { TypeKind } from '../types';
import { DigMode, EmitContext, StdLib } from '../stdlib';
import { assertNumericLiteral, formatFloatLiteral } from './_validate';

/** One `let` binding, its value already emitted. */
export interface EmittedBinding<T = string> {
  name: string;
  value: T;
}

/** One object property, its value already emitted. */
export interface EmittedProperty<T = string> {
  key: string;
  value: T;
}

/** One type definition of a `typedef`, its parser already emitted. */
export interface EmittedDefinition<T = string> {
  name: string;
  parser: T;
}

/** One constraint of a `guard` or `check`, its condition already emitted. */
export interface EmittedConstraint<T = string> {
  label?: string;
  condition: T;
  /**
   * What to say when it does not hold. Built here rather than per target: the
   * wording is the same in all of them, and a label written as a sentence *is*
   * the message — that is how an author replaces Elo's prose with their own.
   */
  message: string;
}

/** One branch of an `alternative`, emitted and with the node it came from. */
export interface EmittedAlternative<T = string> {
  code: T;
  node: IRExpr;
}

/**
 * The few things the walk writes itself, given by each target from the
 * constructors of its code file: no target's code is text.
 */
export interface CodeOps<T> {
  /** How many characters a piece of code prints to. */
  length(code: T): number;
  /** A number, from the digits every target spells the same way. */
  number(digits: string): T;
  paren(code: T): T;
  /** `helper(code, 'kind', …)`: the check of an operand of unknown kind. */
  checked?(helper: string, code: T, kinds: readonly string[]): T;
  /**
   * The same code, marked as a value whose kind is not known: the constructors
   * of the target then refuse to apply a native operation to it. Absent on
   * SQL, where PostgreSQL types every expression before it runs it.
   */
  unproven?(code: T): T;
  /**
   * `helper(code, 'timezone')`: the answer of the program, with how many
   * functions it is, each the answer of the one before, when more than one.
   */
  answered?(helper: string, code: T, timezone: string, functions: number): T;
}

/** How a target spells each kind of IR node. */
export interface Emitter<T = string> {
  /** The stdlib binding: how a `call` is emitted, by name and argument types. */
  lib: StdLib<T>;

  /** What the walk itself has to write, whatever the target. */
  code: CodeOps<T>;

  boolLiteral(value: boolean): T;
  /**
   * A Float literal, given as the digits every target spells the same way.
   * Absent where those digits already denote an IEEE double. SQL has it:
   * PostgreSQL reads `0.1` as an exact `numeric`, not a double.
   */
  floatLiteral?(digits: string): T;
  nullLiteral: T;
  stringLiteral(value: string): T;
  dateLiteral(value: string): T;
  datetimeLiteral(value: string): T;
  durationLiteral(value: string, ctx: EmitContext<T>): T;

  objectLiteral(properties: EmittedProperty<T>[]): T;
  arrayLiteral(elements: T[], ir: IRArrayLiteral, ctx: EmitContext<T>): T;
  /**
   * A variable reference. `bound` is true when an enclosing `let` (or lambda)
   * binds the name; false when it is free. Only SQL distinguishes the two: a
   * free name there is a column of the data, and is not renamed.
   */
  variable(name: string, bound: boolean): T;
  memberAccess(object: T, property: string, ir: IRMemberAccess, ctx: EmitContext<T>): T;

  /**
   * A `let`, its bindings flattened. A chain of them is one scope: the walk
   * collects it, so a target says how one scope is spelled and not how a chain
   * is unnested. A binding that shadows another cannot arrive here — the
   * transform emits it under a name of its own.
   */
  letExpr(bindings: EmittedBinding<T>[], body: T): T;

  ifExpr(condition: T, then: T, otherwise: T, ir: IRIf, ctx: EmitContext<T>): T;
  /** A lambda. Absent when the target has none — SQL. */
  lambda?(params: string[], body: T): T;
  /** Applying one. Absent when the target has none — SQL. */
  apply?(fn: T, args: T[], ir: IRApply): T;
  /** The helper `apply` calls through, which the shared emitter must require. */
  applyHelper?: string;
  alternative(alternatives: EmittedAlternative<T>[], ir: IRAlternative, ctx: EmitContext<T>): T;
  datapath(segments: Array<string | number>): T;

  /** A type definition. Absent when the target has none — SQL. */
  typedef?(definitions: EmittedDefinition<T>[], body: T, ctx: EmitContext<T>): T;
  /** A parser for one type expression, for `typedef` to bind. */
  typeParser?(typeExpr: IRTypeExpr, ctx: EmitContext<T>): T;
  /** A `guard` or `check`. Absent when the target has none — SQL. */
  guard?(constraints: EmittedConstraint<T>[], body: T, guardType: 'guard' | 'check', ctx: EmitContext<T>): T;

  /**
   * The helper that checks the kind of an operand the compiler could not type,
   * called as `helper(value, kind, ...)`. Absent when the target types every
   * expression itself: SQL.
   */
  operandHelper?: string;
  /**
   * The helper that answers whether a value is true in a condition: neither
   * null nor false. Absent on SQL, where a condition is a boolean or refused.
   */
  truthHelper?: string;
  /**
   * The helper that reads what the program answers before its host has it,
   * and refuses a value larger than a walk may read. Absent on SQL, which
   * holds a value as the tree it is.
   */
  resultHelper?: string;
  /** The same for a program that is a function: it reads what that answers. */
  functionHelper?: string;
  /**
   * An operand of a call whose type nothing says, before the binding has it.
   * On SQL, where a column may hold an instant and no helper looks at it.
   */
  unknownOperand?(text: T, operand: IRExpr, call: Extract<IRExpr, { type: 'call' }>, timezone: string): T;
  /**
   * A free name where a value is passed on: a side of a choice, a value bound
   * by a `let`, an element of a list. On SQL, which gives the sides one type
   * and so has to have the column converted before, not the choice after.
   */
  passedOn?(text: T, timezone: string): T;
  /**
   * A Datetime in the answer of the program, as the instant it is in its
   * timezone, or a value of unknown type that may be one. On SQL, where the
   * answer is not walked by `resultHelper`.
   */
  answeredDate?(text: T, timezone: string, known: boolean): T;
  /**
   * The helper that checks an operand held for a type, where the target tells
   * apart values that are one kind to Elo: a Date and a Datetime in Ruby.
   * `operandHelper` for every other type.
   */
  claimHelpers?: Partial<Record<TypeKind, string>>;

  /** What to say when the target cannot express a node at all. */
  unsupported: Partial<Record<IRExpr['type'], string>>;
}

/** What the walk is told about the run, as opposed to about the target. */
export interface WalkOptions<T = string> {
  /** Drop `guard`/`check` assertions, for `--strip-guards`. */
  stripGuards: boolean;
  /**
   * The text of every node written so far, so that no node is walked twice.
   * Created per compile: a node has one place in one program, and so one scope.
   */
  memo: Map<IRExpr, T>;
  /** The visits of this emission, counted: see `Work`. Made by the walk. */
  work?: Work;
  /** The limits of this compile; the defaults when absent. */
  limits?: Limits;
  /** A dig other than the default one: see `digOf`. */
  dig?: DigMode;
  /** The timezone of the program, from `timezoneOf`; the host's when absent. */
  timezone?: string;
  /**
   * The answer goes to another program of Elo and not to a host: its dates
   * stay the calendar dates they are.
   */
  calendarAnswer?: boolean;
  /** The nodes that are dates of the answer, and whether each is known to be a Datetime: see `answeredDate`. */
  answers?: ReadonlyMap<IRExpr, boolean>;
}

/**
 * Emit `ir` for `emitter`, collecting the helpers it needs along the way.
 */
export function emit<T = string>(
  ir: IRExpr,
  emitter: Emitter<T>,
  options: WalkOptions<T>,
  requiredHelpers: Set<string>,
  scope: NameScope = new NameScope()
): T {
  // The position travels with the node, so a refusal — a signature the target
  // has no implementation of, a list SQL cannot hold — says where in the
  // source it is about. Positioned here rather than at each throw site:
  // emission is a recursion, so the node in hand is always the piece of source
  // the refusal is about, and a refusal added later is positioned the same way.
  try {
    // A node stands at one place in the program, so its text is the same however
    // many times an emission asks for it: the second time is a lookup.
    const limits = (options.limits ??= DEFAULT_LIMITS);
    (options.work ??= new Work('the emission', limits.maxWorkPerNode)).visit(ir);
    const written = options.memo.get(ir);
    if (written !== undefined) return written;
    let text = emitNode(ir, emitter, options, requiredHelpers, scope);
    const known = options.answers?.get(ir);
    if (known !== undefined) text = emitter.answeredDate!(text, options.timezone ?? DEFAULT_TIMEZONE, known);
    options.memo.set(ir, text);
    PROVEN.set(ir, builtProven(ir, scope) || isHeld(ir));
    // Checked at every node, and `emitNode` checks what the children add up to
    // before it joins them, so nothing much longer than the limit is ever built.
    assertOutputLength(emitter.code.length(text), limits.maxOutputLength);
    return text;
  } catch (error) {
    throw locate(error, ir.loc);
  }
}

/** The kinds of value that hold no other value: nothing to walk. */
const LEAVES: ReadonlySet<TypeKind> = new Set<TypeKind>([
  'int', 'float', 'bool', 'null', 'string', 'date', 'datetime', 'duration', 'interval', 'fn',
]);
/** Those of them that a host reads in the timezone of the program. */
const DATES: ReadonlySet<TypeKind> = new Set<TypeKind>(['date', 'datetime', 'interval']);

/** Whether an answer has to be read before the host has it. */
function isRead(ir: IRExpr, calendarAnswer: boolean): boolean {
  // The answer of a function that is itself the answer is read as well.
  let answer = ir;
  while (answer.type === 'lambda' || answer.type === 'let' || answer.type === 'guard') answer = answer.body;
  const kind = inferType(answer).kind;
  return PROVEN.get(answer) !== true || !LEAVES.has(kind) || kind === 'fn' || (DATES.has(kind) && !calendarAnswer);
}

/**
 * A whole program: its expression, and its answer read before the host has it.
 *
 * A host writes the answer out, as the tree it stands for, and a value built
 * from shared parts is thirty names of program and a billion values of JSON.
 * So the answer is walked once, counted like any walk (`maxValueSize`), unless
 * it was built by Elo as a value that holds no other.
 */
export function emitProgram<T = string>(
  ir: IRExpr,
  emitter: Emitter<T>,
  options: WalkOptions<T>,
  requiredHelpers: Set<string>
): T {
  const text = emit(ir, emitter, options, requiredHelpers);
  if (!emitter.resultHelper || !emitter.code.checked || !emitter.code.answered) return text;
  if (!isRead(ir, options.calendarAnswer === true)) return text;
  const functions = options.calendarAnswer || !emitter.functionHelper ? 0 : functionsAnswered(ir);
  const helper = functions > 0 && emitter.functionHelper
    ? emitter.functionHelper
    : emitter.resultHelper;
  requiredHelpers.add(helper);
  return options.calendarAnswer
    ? emitter.code.checked(helper, text, [])
    : emitter.code.answered(helper, text, options.timezone ?? DEFAULT_TIMEZONE, functions);
}

/**
 * The longest code one expression may compile to, in characters. Nested calls
 * that each repeat their operands grow without bound: a program of a few hundred
 * characters can compile to hundreds of megabytes. Linear output rarely comes
 * near this; a refusal is an Elo error, where a host would otherwise get a
 * RangeError or a process that runs out of memory.
 */
export const MAX_OUTPUT_LENGTH = DEFAULT_LIMITS.maxOutputLength;

function assertOutputLength(length: number, max: number): void {
  if (length <= max) return;
  throw new Error(
    `The compiled code for this expression is longer than ${max} characters, ` +
    `so it is refused. Split the expression, or reduce its nesting. This is ${raise('maxOutputLength')}.`
  );
}

/**
 * The operands of a call whose kind has to be checked when it runs, with the
 * kinds they may have. This is the one place it is decided: a binding asks for
 * the text of an operand and gets it checked, so no binding can leave it out.
 */
const FUNCTION: readonly ValueKind[] = ['Function'];

function unprovenOperands<T>(ir: IRExpr, emitter: Emitter<T>): ReadonlyMap<IRExpr, readonly string[]> {
  const unproven = new Map<IRExpr, readonly string[]>();
  if (ir.type !== 'call' || !emitter.operandHelper) return unproven;
  const kinds = operandKinds(ir.fn, ir.args.length);
  ir.args.forEach((arg, i) => {
    const accepted = kinds[i];
    if (!accepted) return;
    const type = ir.argTypes[i].kind;
    // An operand of a type the function does not take is checked as well, and
    // refused when it runs. Its type is known, which is why nobody looked: with
    // another operand unknown the call takes the implementation written for
    // anything, and that one hands each operand to the target.
    const own = type === 'fn' ? FUNCTION : kindsOfType(type);
    if (type === 'any' || (own !== null && !own.every((kind) => accepted.includes(kind)))) {
      unproven.set(arg, accepted);
    }
  });
  return unproven;
}

/**
 * Whether the kind of what a node answers is known from how it is built.
 *
 * A type is what the compiler worked out, and the implementation of a call is
 * chosen from it. It is not a proof: the type of a field comes from a model of
 * the record, the type of the input from a declaration nobody checks, the type
 * of a lambda's parameter from the checker. Each of those has been wrong, and
 * a bare operator of the target was written on it.
 *
 * So the walk keeps the two apart. Proven is a literal, the answer of one of
 * Elo's own functions (the matrix holds each to the type the table declares),
 * a name bound to one, and a choice between proven values. A field read, an
 * application and a name bound to anything else are not, whatever their type:
 * `emitOperand` has them checked when they run.
 *
 * One declaration is a proof, because the host asked for it: under a declared
 * input type the input was read by that type before anything else, or the host
 * vouches for it. `held.ts` follows that value through the program (`isHeld`).
 *
 * Read off the children, which the walk has emitted first, so nothing here
 * recurses.
 */
const PROVEN = new WeakMap<IRExpr, boolean>();

function builtProven(ir: IRExpr, scope: NameScope): boolean {
  const known = (child: IRExpr): boolean => PROVEN.get(child) === true;
  switch (ir.type) {
    case 'int_literal':
    case 'float_literal':
    case 'bool_literal':
    case 'null_literal':
    case 'string_literal':
    case 'date_literal':
    case 'datetime_literal':
    case 'duration_literal':
    case 'object_literal':
    case 'array_literal':
    case 'lambda':
    case 'datapath':
      return true;
    case 'variable':
      return scope.proves(ir.name);
    case 'call':
      return ir.resultType.kind !== 'any';
    case 'let': {
      // A chain of `let`s is emitted as one scope, and its body once.
      let body: IRExpr = ir;
      while (body.type === 'let') body = body.body;
      return known(body);
    }
    case 'if':
      return known(ir.then) && known(ir.else);
    case 'alternative':
      return ir.alternatives.every(known);
    case 'typedef':
    case 'guard':
      return known(ir.body);
    case 'member_access':
    case 'apply':
      return false;
  }
}

function emitNode<T>(
  ir: IRExpr,
  emitter: Emitter<T>,
  options: WalkOptions<T>,
  requiredHelpers: Set<string>,
  scope: NameScope
): T {
  const { code } = emitter;
  // What this node's children add up to. Refused as soon as it passes the limit,
  // before they are joined: a wide node of large children would otherwise build
  // many times the limit before its own text was checked.
  let produced = 0;
  const emitIn = (child: IRExpr, childScope: NameScope): T => {
    const text = emit(child, emitter, options, requiredHelpers, childScope);
    produced += code.length(text);
    assertOutputLength(produced, (options.limits ?? DEFAULT_LIMITS).maxOutputLength);
    return text;
  };
  const recurse = (child: IRExpr) => emitIn(child, scope);
  // A column of the answer is read by `answeredDate`, which wants it as it is.
  const passOn = (child: IRExpr, childScope: NameScope = scope): T => {
    const text = emitIn(child, childScope);
    return emitter.passedOn && child.type === 'variable' && child.name !== '_' && !childScope.has(child.name) && !options.answers?.has(child)
      ? emitter.passedOn(text, options.timezone ?? DEFAULT_TIMEZONE)
      : text;
  };

  // A stdlib emission may write an operand more than once, and asks for its text
  // each time. The operand is walked once: walked again, it would double the
  // work at every level of nesting.
  const operands = new Map<IRExpr, T>();
  const unproven = unprovenOperands(ir, emitter);
  const emitOperand = (child: IRExpr): T => {
    let text = operands.get(child);
    if (text === undefined) {
      text = recurse(child);
      const kinds = unproven.get(child);
      if (ir.type === 'call' && CONDITIONS.has(ir.fn) && (ir.fn !== 'assert' || ir.args.indexOf(child) === 0)) {
        // The operands of `and`, `or` and `not`, and the first of `assert`.
        text = asCondition(child, text);
      } else if (kinds) {
        if (!code.checked) throw new Error('This target names an operand helper and cannot write its call');
        requiredHelpers.add(emitter.operandHelper!);
        text = code.checked(emitter.operandHelper!, text, kinds);
      } else if (ir.type === 'call' && emitter.operandHelper) {
        const type = ir.argTypes[ir.args.indexOf(child)];
        const claimed = type === undefined ? null : kindsOfType(type.kind);
        if (type?.kind === 'any') {
          if (code.unproven) text = code.unproven(text);
        } else if (claimed && PROVEN.get(child) !== true) {
          // Typed and not proven: the implementation was chosen from the type,
          // so the value is held to it before that implementation sees it.
          if (!code.checked) throw new Error('This target names an operand helper and cannot write its call');
          const helper = emitter.claimHelpers?.[type.kind] ?? emitter.operandHelper;
          requiredHelpers.add(helper);
          text = code.checked(helper, text, claimed);
        }
      }
      if (emitter.unknownOperand && ir.type === 'call' && ir.argTypes[ir.args.indexOf(child)]?.kind === 'any') {
        text = emitter.unknownOperand(text, child, ir, options.timezone ?? DEFAULT_TIMEZONE);
      }
      operands.set(child, text);
    }
    return text;
  };

  // In a condition, null and false are false and every other value is true.
  // That is Ruby's own rule and nobody else's: '' and [] are false on Python,
  // 0 on JavaScript and Python. So a condition is handed to the target as a
  // Bool: one by how it was built, or made one by the truth helper. SQL names
  // no helper: PostgreSQL refuses a condition that is not a boolean.
  const asCondition = (child: IRExpr, text: T): T => {
    if (!emitter.truthHelper) return text;
    if (PROVEN.get(child) === true && inferType(child).kind === 'bool') return text;
    if (!code.checked) throw new Error('This target names a truth helper and cannot write its call');
    requiredHelpers.add(emitter.truthHelper);
    return code.checked(emitter.truthHelper, text, []);
  };
  const emitCondition = (child: IRExpr): T => asCondition(child, recurse(child));

  const ctx: EmitContext<T> = {
    emit: emitOperand,
    emitCondition,
    emitOnce: recurse,
    requireHelper: (name) => requiredHelpers.add(name),
    timezone: options.timezone ?? DEFAULT_TIMEZONE,
    dig: options.dig,
  };

  const refuse = (): never => {
    throw new Error(emitter.unsupported[ir.type] ?? `${ir.type} is not supported by this target`);
  };

  switch (ir.type) {
    // Numbers are spelled the same by every target, down to how a float that
    // happens to be integral is written.
    case 'int_literal':
      return code.number(assertNumericLiteral(ir.value).toString());

    case 'float_literal': {
      const digits = formatFloatLiteral(ir.value);
      return emitter.floatLiteral ? emitter.floatLiteral(digits) : code.number(digits);
    }

    case 'bool_literal':
      return emitter.boolLiteral(ir.value);

    case 'null_literal':
      return emitter.nullLiteral;

    case 'string_literal':
      return emitter.stringLiteral(ir.value);

    case 'date_literal':
      return emitter.dateLiteral(ir.value);

    case 'datetime_literal':
      return emitter.datetimeLiteral(ir.value);

    case 'duration_literal':
      return emitter.durationLiteral(ir.value, ctx);

    case 'object_literal':
      return emitter.objectLiteral(
        (ir as IRObjectLiteral).properties.map(p => ({ key: p.key, value: recurse(p.value) }))
      );

    case 'array_literal':
      return emitter.arrayLiteral(ir.elements.map(element => passOn(element)), ir, ctx);

    case 'variable':
      return emitter.variable(ir.name, scope.has(ir.name));

    case 'member_access':
      return emitter.memberAccess(recurse(ir.object), ir.property, ir, ctx);

    case 'let': {
      // A chain of `let`s is one scope. Collected here so that a target says
      // how one scope is spelled rather than how a chain is unnested — SQL
      // nests it, the other three emit a flat sequence, and both come out the
      // same whether the chain was one node or ten.
      // Each value sees the names bound before it, and the body sees all of
      // them: the scope the variable emitter needs to tell a bound name from a
      // free one.
      const bindings: EmittedBinding<T>[] = [];
      let current: IRExpr = ir;
      const inScope = new NameScope(scope);
      while (current.type === 'let') {
        for (const binding of current.bindings) {
          bindings.push({ name: binding.name, value: passOn(binding.value, inScope) });
          inScope.add(binding.name, PROVEN.get(binding.value) === true);
        }
        current = current.body;
      }
      return emitter.letExpr(bindings, emitIn(current, inScope));
    }

    case 'call':
      return emitter.lib.emit(ir.fn, ir.args, ir.argTypes, ctx);

    case 'if':
      return emitter.ifExpr(emitCondition(ir.condition), passOn(ir.then), passOn(ir.else), ir, ctx);

    case 'lambda':
      if (!emitter.lambda) return refuse();
      return emitter.lambda(ir.params.map(p => p.name), emitIn(ir.body, new NameScope(scope, ir.params.map(p => p.name))));

    case 'apply':
      if (!emitter.apply) return refuse();
      if (emitter.applyHelper) requiredHelpers.add(emitter.applyHelper);
      return emitter.apply(recurse(ir.fn), ir.args.map(recurse), ir);

    case 'alternative':
      return emitter.alternative(
        ir.alternatives.map(node => ({ code: passOn(node), node })),
        ir as IRAlternative,
        ctx
      );

    case 'datapath':
      return emitter.datapath(ir.segments);

    case 'typedef': {
      if (!emitter.typedef || !emitter.typeParser) return refuse();
      const typeParser = emitter.typeParser;
      const definitions = ir.definitions.map(definition => ({
        name: definition.name,
        parser: typeParser(definition.typeExpr, ctx),
      }));
      return emitter.typedef(definitions, recurse(ir.body), ctx);
    }

    case 'guard': {
      const body = recurse(ir.body);
      if (options.stripGuards) return body;
      if (!emitter.guard) return refuse();
      const constraints = ir.constraints.map(c => {
        const label = c.label;
        return {
          label,
          condition: emitCondition(c.condition),
          message: constraintMessage(ir.guardType, label),
        };
      });
      return emitter.guard(constraints, body, ir.guardType, ctx);
    }
  }
}

/**
 * What a failed `guard`, `check` or constraint says.
 *
 * One wording for every target. A label holding a space is taken as the whole
 * message, which is how an author replaces Elo's prose with their own.
 */
export function constraintMessage(what: string, label?: string): string {
  if (!label) return `${what} failed`;
  return label.includes(' ') ? label : `${what} '${label}' failed`;
}

/**
 * The helpers an emission needs, and the ones those call, sorted so that the
 * same expression always emits the same bytes.
 *
 * What a helper calls is read off its source, so a helper cannot be emitted
 * without one it uses.
 */
export function resolveHelpers(
  required: ReadonlySet<string>,
  helpers: Readonly<Record<string, string>>
): string[] {
  const all = new Set(required);
  // A Set visits what is added to it while it is walked, so this is transitive.
  for (const helper of all) {
    const source = (ownEntry(helpers, helper) ?? '').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const [name] of source.matchAll(/\b[kp]_?[A-Za-z]\w*/g)) {
      if (ownEntry(helpers, name) !== undefined) all.add(name);
    }
  }
  return [...all].sort();
}
