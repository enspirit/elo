/**
 * The limits of one compile.
 *
 * Elo compiles programs that somebody else wrote, so everything the compiler
 * does on their behalf is bounded: how deep it recurses, how much it reads,
 * how much it writes. Each bound used to be a constant in the file that
 * needed it. They are one value here, which a host passes as `limits` to
 * whatever it calls — `parse`, `loadProgram`, `typecheck`, `compileTo...`,
 * `compile` — and of which it gives only the limits it wants changed.
 *
 * The defaults are for what Elo is written for: an expression a person wrote,
 * a formula or a rule, not a generated program. A host that compiles larger
 * programs raises the limit it meets, and the refusal names it.
 */
export interface Limits {
  /**
   * How many characters a source may be: a program, a module it imports, a
   * type written as text. Refused before it is read, so nothing past this
   * point works on more than this.
   */
  maxSourceLength: number;
  /**
   * How deep an expression may nest: parentheses, calls, lets. The parser,
   * the checker and the transform recurse per level, so this is what keeps a
   * program from overflowing the stack of the host.
   */
  maxDepth: number;
  /**
   * How many values an AST may hold: nodes, records, lists and leaves. A
   * source line is a handful of values per token. A cyclic AST handed through
   * the API is refused by the same count.
   */
  maxAstValues: number;
  /** How many characters of code one expression may compile to. */
  maxOutputLength: number;
  /** How many distinct modules one program may import, directly or not. */
  maxModules: number;
  /** How deep a chain of imports may go. */
  maxImportDepth: number;
  /**
   * How many types a named type may be once the types it names are written
   * out in it, defined in the program or imported. A definition that names
   * the one before it twice doubles per definition, and a value is checked
   * against a type as the type is written out: this is also what one value
   * may cost to check when the compiled code runs.
   */
  maxTypeSize: number;
  /**
   * How many times a stage of the compiler may read each part of the program,
   * on average. Every compile that did not finish was one part read once per
   * level of something around it; past this, the program is refused.
   */
  maxWorkPerNode: number;
  /**
   * The most one operation of the compiled code may build, in characters of
   * a string or elements of a list: `+` and `concat`, a string repeated or
   * padded, what `replace`, `replaceAll`, `join`, `flat` and `String` answer,
   * the list a `patch` grows, the bits of an exponentiation on JavaScript
   * (on Ruby and Python a whole number is one a float holds: `k_whole`). It is not a
   * limit on the strings a program holds or is given: a host's longer string
   * is read, and what a whole run builds is the host's to bound. Unlike the limits
   * above this one is met when the compiled code runs: it is written into the
   * helpers of the compile, and into the SQL prelude a host installs.
   */
  maxStringLength: number;
  /**
   * What one search in a text may cost when the compiled code runs: the
   * characters of the text times those of what is looked for. A host's own
   * search costs that on a chosen pattern, inside one call that a timeout
   * does not interrupt. Written into the helpers and the SQL prelude too.
   */
  maxSearchCost: number;
  /**
   * How many values one operation of the compiled code may read when it
   * walks a value to its leaves: `==`, `String`, `deepMerge`, `unique`,
   * `contains` on a list, the check of a value against a type, and the
   * answer of the program, which is read once before the host has it
   * (`kResult`): a host writes the answer out. A value
   * built from shared parts (`let b = [a, a], c = [b, b]`) is as many values
   * as it is written out, which doubles with each line, and a walk reads it
   * so. On JavaScript `unique` counts a long text once more per 4,096
   * characters it reads. Written into the helpers; SQL holds a value written
   * out already.
   */
  maxValueSize: number;
  /**
   * How many values may stand one inside another in a value such an
   * operation walks, and in the answer of the program. A walk calls itself
   * per level, and `let b = [a], c = [b]` makes a level per name: past the
   * host's stack that was the host's own error. Written into the helpers.
   */
  maxValueDepth: number;
  /**
   * How many characters the strings and the keys of the answer of a program
   * may have together, each counted once per place it stands: a host writes
   * the answer out, and one long string held a thousand times is a thousand
   * long strings of JSON. Written into the helpers.
   */
  maxAnswerLength: number;
  /**
   * How many functions of the program may be running one inside another. A
   * function ends (`src/functions.ts`), and one that takes a function may still
   * call as deep as it likes: `twice(twice)(twice)(twice)(twice)(f)` is a
   * line of program and more calls, one inside another, than any host has
   * room for, which was the host's own error. Written into the helpers.
   */
  maxRunDepth: number;
  /**
   * The seven below are about the shape of a program as a person writes it,
   * and are low on purpose (`src/nesting.ts`): how many `let` may be written
   * inside one another. The names of one `let` are not counted.
   */
  maxLetDepth: number;
  /** How many records and lists may be written inside one another. */
  maxLiteralDepth: number;
  /** How many functions may be written inside one another. */
  maxLambdaDepth: number;
  /**
   * How many calls may be written inside one another: a call in an operand of
   * a call, which is what each step of a pipe is. Not low like its neighbours:
   * a nested call is measured cheap on every target, and `maxDepth` stops a
   * program before this does unless a host raises it.
   */
  maxCallDepth: number;
  /** How many guards and checks may be written inside one another. */
  maxGuardDepth: number;
  /** How many types (a record, a list, a constraint) may be written inside one another. */
  maxTypeDepth: number;
  /** How many types one union may name. */
  maxUnionMembers: number;
  /**
   * How many types a value may be one of, in a union the compiler forms:
   * the branches of an `if`, the elements of a list, the operands of `|`, or
   * unions written one in another through their names. Nobody writes these
   * unions, and every use of one looks at each member.
   */
  maxInferredUnionMembers: number;
}

export const DEFAULT_LIMITS: Readonly<Limits> = Object.freeze({
  maxSourceLength: 100_000,
  maxDepth: 100,
  maxAstValues: 100_000,
  maxOutputLength: 1_000_000,
  maxModules: 50,
  maxImportDepth: 8,
  maxTypeSize: 10_000,
  maxWorkPerNode: 16,
  maxStringLength: 1_000_000,
  maxSearchCost: 100_000_000,
  maxValueSize: 1_000_000,
  maxValueDepth: 100,
  maxAnswerLength: 10_000_000,
  maxRunDepth: 100,
  maxLetDepth: 8,
  maxLiteralDepth: 8,
  maxLambdaDepth: 4,
  maxCallDepth: 256,
  maxGuardDepth: 8,
  maxTypeDepth: 8,
  maxUnionMembers: 8,
  maxInferredUnionMembers: 32,
});

/** The names of the limits, for a host or a command line that reads them from text. */
export const LIMIT_NAMES = Object.keys(DEFAULT_LIMITS) as ReadonlyArray<keyof Limits>;

/**
 * The limits of a compile: the defaults, with what the host changed.
 *
 * A limit is a whole number of at least one. Anything else is refused, and so
 * is a name that is not a limit: a limit misspelled is a limit not applied,
 * which nobody would see.
 */
export function limitsOf(given?: Partial<Limits>): Limits {
  if (given === undefined) return DEFAULT_LIMITS;
  if (given === null || typeof given !== 'object') throw new Error('limits must be an object');
  const limits: Limits = { ...DEFAULT_LIMITS };
  for (const name of Object.keys(given)) {
    if (!LIMIT_NAMES.includes(name as keyof Limits)) {
      throw new Error(`'${name}' is not a limit of the compiler. The limits are: ${LIMIT_NAMES.join(', ')}`);
    }
    const value = given[name as keyof Limits];
    if (value === undefined) continue;
    if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1) {
      throw new Error(`The limit ${name} must be a whole number of at least 1`);
    }
    limits[name as keyof Limits] = value;
  }
  return limits;
}

/** How a refusal says which limit was met, and that a host can raise it. */
export function raise(name: keyof Limits): string {
  return `the limit '${name}' of the compiler, which the host can raise`;
}

/**
 * One limit read from text, as a command line gives it: `maxDepth=200`.
 * Added to what was read before, and checked as `limitsOf` checks.
 */
export function limitFromText(text: string, before: Partial<Limits> = {}): Partial<Limits> {
  const found = /^([A-Za-z]+)=([0-9]{1,15})$/.exec(text);
  if (found === null) {
    throw new Error(`A limit is written name=number, as in maxDepth=200, not '${text}'. The limits are: ${LIMIT_NAMES.join(', ')}`);
  }
  const limits = { ...before, [found[1]]: Number(found[2]) };
  limitsOf(limits);
  return limits;
}
