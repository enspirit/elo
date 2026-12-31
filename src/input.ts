/**
 * The input of a program, when the host says what it is.
 *
 * Two options, on every compile function and on `eloc`:
 *
 * - `inputType` declares the type of `_`. The whole program is then typed
 *   strictly, and refused when a call in it is not known to be right; and the
 *   input is read once, by Elo's own schema, before anything of the program
 *   runs: `_` is what `_ |> T` answers, converted values included.
 * - `trustInput` leaves that reading out, for a host that knows its input is of
 *   the type already.
 *
 * Nothing here checks a value. The reading is a type definition and its
 * application, written around the program like the ones an author writes, so
 * there is one way to read a value by a type.
 *
 * SQL has no type definitions, so the reading is not written around the
 * program there: `_` itself is what `elo_input($1, T)` of the prelude answers,
 * wherever the program names it. A constraint is a program and `elo_input` runs
 * none, so a type that holds one is refused and not read without it.
 */
import { Expr, TypeExpr, functionCall, letExpr, typeDef, variable } from './ast';
import { assertAst } from './ast-validator';
import { Limits, limitsOf } from './limits';
import { assertNesting } from './nesting';
import { parseTypeExpr } from './parser';
import { Diagnostic, formatDiagnostic, typecheckWithAnnotations } from './typecheck';
import { InputReading, TransformOptions } from './transform';

export interface InputOptions {
  /**
   * The type of the input `_`: `'{ total: Int }'`, or what `parseTypeExpr`
   * answers for it. The program is typed strictly, and the input is read by
   * this type before the program runs. `Any` reads nothing: the program is
   * then to read its input itself, with `_ |> Order`.
   */
  inputType?: string | TypeExpr;
  /**
   * The input is of its `inputType` already, converted values included, and is
   * not read by it. On an input that is not, the compiled code has no defined
   * behaviour. Needs `inputType`.
   */
  trustInput?: boolean;
}

/** A program refused under a declared input type: every reason, with its position. */
export class TypecheckError extends Error {
  constructor(readonly diagnostics: readonly Diagnostic[]) {
    super(diagnostics.map(formatDiagnostic).join('\n'));
    this.name = 'TypecheckError';
  }
}

/** Options of 1.x, which a host may still give without its compiler telling it. */
const GONE = ['strict', 'typecheck', 'optimize'];

/** What the options of a compile say of its input, refused where they do not go together. */
export function assertInputOptions(options: InputOptions & { stripGuards?: boolean } = {}): void {
  for (const name of GONE) {
    if ((options as Record<string, unknown>)[name] !== undefined) {
      throw new Error(`The option ${name} is gone: declare the type of the input with inputType, which types the program strictly`);
    }
  }
  if (options.trustInput && options.inputType === undefined) {
    throw new Error('trustInput says that the input is of its type, and needs that type: give inputType (--input-type)');
  }
  if (options.stripGuards && !options.trustInput) {
    throw new Error('stripGuards drops what the program checks, which only a trusted input can do without: give trustInput (--trust-input)');
  }
}

interface CompileOptions extends InputOptions {
  limits?: Partial<Limits>;
  types?: TransformOptions['types'];
  forceDynamic?: boolean;
  stripGuards?: boolean;
}

/**
 * The program a target compiles, and how: `expr` itself without a declared
 * input, and `expr` under the reading of its input with one.
 */
export function readInput(
  expr: Expr,
  options: CompileOptions = {},
  target: { sql?: boolean } = {}
): { expr: Expr; options: TransformOptions; sqlInput?: TypeExpr } {
  assertInputOptions(options);
  const { forceDynamic, limits } = options;
  const common = { forceDynamic, limits, allowUndefinedVariables: target.sql };
  if (options.inputType === undefined) return { expr, options: { ...common, types: options.types } };

  const type = typeof options.inputType === 'string' ? parseTypeExpr(options.inputType, { limits }) : options.inputType;
  const bounds = limitsOf(limits);
  assertAst(expr, { maxValues: bounds.maxAstValues });
  assertNesting(expr, bounds);
  assertAst(type, { root: 'typeExpr', maxValues: bounds.maxAstValues });

  if (target.sql) {
    assertNesting(type, bounds);
    const types = typed(expr, { limits, allowUndefinedVariables: true, inputType: type });
    const read = !options.trustInput && !(type.kind === 'type_ref' && type.name === 'Any');
    return { expr, options: { ...common, types }, sqlInput: read ? type : undefined };
  }
  if (type.kind === 'type_ref' && type.name === 'Any') {
    if (options.trustInput) throw new Error('An input of type Any is not read, so there is nothing to trust: trustInput (--trust-input) needs its type');
    return { expr, options: { ...common, types: typed(expr, { limits }), input: { trusted: false } } };
  }

  // let _ = _ |> Input in <the program>, whose own names cannot reach `Input`.
  const typeName = unusedTypeName(expr);
  const program = typeDef(typeName, type, letExpr([{ name: '_', value: functionCall(typeName, [variable('_')]) }], expr));
  // The nesting of the program was held to its limits above: these are ours.
  const wider = { ...limits, maxLetDepth: bounds.maxLetDepth + 1, maxDepth: bounds.maxDepth + 2 };
  const input: InputReading = { typeName, trusted: options.trustInput === true };
  return { expr: program, options: { ...common, limits: wider, types: typed(program, { limits: wider }), input } };
}

/** The types strict typing finds in a program, which is refused when it finds a mistake. */
function typed(expr: Expr, options: Parameters<typeof typecheckWithAnnotations>[1]): TransformOptions['types'] {
  const { types, diagnostics } = typecheckWithAnnotations(expr, { ...options, strict: true });
  if (diagnostics.length > 0) throw new TypecheckError(diagnostics);
  return types;
}

/** A name for the type of the input that no node of the program has. */
function unusedTypeName(expr: Expr): string {
  const names = new Set<unknown>();
  const seen = new Set<object>();
  const todo: unknown[] = [expr];
  while (todo.length > 0) {
    const value = todo.pop();
    if (value === null || typeof value !== 'object') names.add(value);
    else if (!seen.has(value)) {
      seen.add(value);
      todo.push(...Object.values(value));
    }
  }
  let name = 'Input';
  for (let i = 2; names.has(name); i++) name = `Input${i}`;
  return name;
}
