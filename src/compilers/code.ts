/**
 * What the four targets' code has in common.
 *
 * A compiler does not build text. It builds `Code` values, and only the
 * constructors of its target's own file (`sql-code.ts`, `js-code.ts`, …) can
 * make one: each of those files asks for its kit here, once, and the kit holds
 * the only function that turns text into `Code`. A second request for the same
 * target is refused, so no other module can obtain it.
 *
 * `Code<'sql'>` is not `Code<'js'>`: a piece of one target cannot be written
 * into another, when Elo is built or when it runs.
 *
 * Every target's file is made of the same parts, and the tests hold each to
 * them (`code-contract.unit.test.ts`):
 *
 * * closed lists of the names it may write — functions, methods, operators —
 *   checked by `listed` when it runs as well as by the type;
 * * the writers through which a string of the program enters an emission:
 *   a string, a number, a name, a key, a path segment, a pattern. Each escapes
 *   or validates inside itself, so an emitter cannot forget to;
 * * fixed shapes for what is neither.
 */

// Not exported: holding it is what lets the kit build a Code.
const KEY = Symbol('code');

/** A piece of target code that a target's constructors wrote. */
export class Code<Target extends string> {
  private readonly made = true;
  /** @internal Use the constructors of the target. */
  constructor(
    readonly target: Target,
    private readonly text: string,
    key: typeof KEY,
    /**
     * Whether the kind of the value is not known: the compiler could not type
     * it and no check was written around it. The walk says so, and a
     * constructor that would apply the target's own operator, method or
     * property to it refuses.
     */
    readonly unproven: boolean = false
  ) {
    if (key !== KEY) throw new Error(`Code is built with the constructors of its target, not from text`);
  }
  /** How many characters it prints to. */
  get length(): number {
    return this.text.length;
  }
  /** @internal */
  static textOf(code: Code<string>, key: typeof KEY): string {
    if (key !== KEY) throw new Error('The text of a Code is read through its target');
    return code.text;
  }
}

export interface CodeKit<Target extends string> {
  /** Text as code. The one place it happens; never exported by a target. */
  make(text: string): Code<Target>;
  /** The text of a piece of this target's code, and a refusal of anything else. */
  text(code: Code<Target>): string;
  /** `a, b, c`. */
  list(items: ReadonlyArray<Code<Target>>): string;
  /**
   * The text of an operand the target is about to apply its own semantics to:
   * an operator, a method, a property, a native function. Refused when the
   * kind of the value is not known, because the target's operator accepts
   * more than Elo's does. `what` names the operation, for the error.
   */
  proven(code: Code<Target>, what: string): string;
  /** The same code, marked as a value whose kind is not known. */
  unproven(code: Code<Target>): Code<Target>;
  /** `(x)`, which is as known as `x` is. */
  paren(code: Code<Target>): Code<Target>;
  /**
   * A name taken in a closed list. The type says so when Elo is built; this
   * says so when it runs, for a caller the type did not stop.
   */
  listed<T extends string>(names: readonly T[], name: T, what: string): T;
}

const issued = new Set<string>();

/** The kit of one target. Asked for once, by the file that holds its constructors. */
export function codeKit<Target extends string>(target: Target, language: string): CodeKit<Target> {
  if (issued.has(target)) throw new Error(`The code kit of ${target} was already issued`);
  issued.add(target);

  const text = (code: Code<Target>): string => {
    if (!(code instanceof Code) || code.target !== target) {
      throw new Error(`Not ${language} code: ${language} is built with the constructors of its target`);
    }
    return Code.textOf(code, KEY);
  };
  return {
    make: value => new Code(target, value, KEY),
    text,
    proven: (code, what) => {
      const written = text(code);
      if (code.unproven) {
        throw new Error(
          `${language}: ${what} on a value whose kind is not known. The target's own operation accepts more than ` +
          `Elo's does: check the operand (give the function its signatures in typedefs.ts) or call a helper that does.`
        );
      }
      return written;
    },
    unproven: code => new Code(target, text(code), KEY, true),
    paren: code => new Code(target, `(${text(code)})`, KEY, code.unproven),
    list: items => items.map(text).join(', '),
    listed: (names, name, what) => {
      if (typeof name !== 'string' || !names.includes(name)) {
        throw new Error(`${JSON.stringify(name)} is not ${what} Elo writes in ${language}`);
      }
      return name;
    },
  };
}

/** A number, as every target spells it. */
const NUMBER_RE = /^-?\d+(\.\d+)?(e[+-]?\d+)?$/;

/** The digits of a number, or a refusal. */
export function digitsOf(value: string | number, language: string): string {
  const text = String(value);
  if (!NUMBER_RE.test(text)) throw new Error(`Invalid numeric literal for ${language}: ${JSON.stringify(text)}`);
  return text;
}
