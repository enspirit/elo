/**
 * High-level compile API for Elo
 *
 * Compiles Elo expressions to callable JavaScript functions with
 * runtime dependency injection.
 */

import { Limits } from './limits';
import { InputOptions } from './input';
import { parse } from './parser';
import { compileToJavaScript } from './compilers/javascript';
import { resolveHelpers } from './compilers/_emit';
import { JS_HELPERS } from './runtime';
import { loadProgram, scopeProgram } from './modules';
import type { LoadedProgram, ModuleLoader } from './modules';

/**
 * Runtime dependencies that can be injected into compiled functions.
 * All dependencies used by the JS compiler should be listed here.
 */
export interface EloRuntime {
  DateTime?: unknown;
  Duration?: unknown;
  Interval?: unknown;
}

/**
 * Options for the compile function
 */
export interface CompileOptions extends InputOptions {
  runtime?: EloRuntime;
  /**
   * How to find and read an imported module.
   *
   * Without one, an import is refused — there is nothing for the compiler to
   * read from, and reading files is a capability a host grants rather than
   * one the compiler takes. `nodeLoader` from `@enspirit/elo/node` reads the
   * filesystem; a host may pass its own over a map of sources, a database or
   * a bundler's virtual filesystem.
   */
  loader?: ModuleLoader;
  /**
   * Which file the source came from.
   *
   * An import is resolved against it, and a diagnostic names it. Without one,
   * a path is resolved against the loader's own base.
   */
  file?: string;
  /**
   * What a header already resolved to, from `loadProgram`.
   *
   * For a source read one expression per line — `readProgram(body, true)` —
   * where the header was lifted off the top once and scopes every line. With
   * it, the source is read as an expression under that scope and may hold no
   * header of its own.
   */
  scope?: LoadedProgram;
  /**
   * The limits of this compile, where they differ from the defaults.
   *
   * Everything the compiler does for a program is bounded, and the defaults
   * are for an expression a person wrote. See `Limits`.
   */
  limits?: Partial<Limits>;
  /**
   * The timezone of the program, by its IANA name: `Europe/Brussels`. NOW and
   * TODAY are read in it, and Date, Datetime and a declared field convert to
   * it what says another. The one of the host by default.
   */
  timezone?: string;
  /**
   * What reads a field, in the place of the default dig: `'attributes'`, the
   * ready-made one that reads the objects of the host too, or a function of
   * yours, `(value, name) => field`, asked for every field the program reads
   * and never about null. See https://elo-lang.org/host-objects. The default
   * one is exported as `dig`.
   */
  dig?: 'default' | 'attributes' | ((value: unknown, name: string) => unknown);
}

/**
 * List of runtime dependency names to inject.
 * Must match the keys in EloRuntime.
 */
const RUNTIME_DEPS = ['DateTime', 'Duration', 'Interval'] as const;

/**
 * Compiles an Elo expression to a callable JavaScript function.
 *
 * Every Elo expression compiles to a function that takes `_` (the implicit input) as parameter.
 * You call the returned function with your input value.
 *
 * @example
 * ```typescript
 * import { compile } from '@enspirit/elo';
 * import { DateTime, Duration } from 'luxon';
 *
 * // Simple expression using _ (implicit input)
 * const addTen = compile<(x: number) => number>(
 *   '_ + 10',
 *   { runtime: { DateTime, Duration } }
 * );
 * addTen(5); // => 15
 *
 * // Temporal expression
 * const inThisWeek = compile<(d: unknown) => boolean>(
 *   'Datetime(_) in SOW ... EOW',
 *   { runtime: { DateTime, Duration }, timezone: 'Europe/Brussels' }
 * );
 * inThisWeek(DateTime.now()); // => true or false
 *
 * // A source that imports, given something to read from
 * import { nodeLoader } from '@enspirit/elo/node';
 *
 * const greet = compile<(input: null) => unknown>(
 *   "import { double } from './helpers'\nfn( n ~> double(n) + 1 )",
 *   { runtime: { DateTime, Duration }, loader: nodeLoader(), file: 'main.elo' }
 * );
 *
 * // An input of a known type: checked and converted once, before the program
 * // runs, and the program refused here if it can go wrong on that type
 * const total = compile<(input: unknown) => number>(
 *   '_.qty * _.price',
 *   { runtime: { DateTime, Duration }, inputType: '{ qty: Int, price: Float }' }
 * );
 * ```
 */
/**
 * The default dig: what `_.price` reads when the host installs none. An own
 * property of a record, and null of anything else. For a dig of yours to fall
 * back on.
 */
export const dig: (value: unknown, name: string) => unknown =
  new Function(`${resolveHelpers(new Set(['kMember']), JS_HELPERS).map(name => JS_HELPERS[name]).join('\n')}\nreturn (value, name) => typeof name === 'string' ? kMember(value, name) : null;`)();

export function compile<T = unknown>(
  source: string,
  options?: CompileOptions
): T {
  const { file } = options ?? {};
  const limits = options?.limits;
  // Positions are recorded so that a refusal says which line of which file it
  // is about — including the file, when the source came from one or from a
  // module it imported.
  const parserOptions = { locations: true, file, limits };

  // A scope already resolved is a program whose header was read once, for a
  // source read one expression per line; otherwise this source is the program
  // and its own header is read here.
  const scope = options?.scope
    ?? loadProgram(source, { loader: options?.loader, file, locations: true, limits });
  const body = options?.scope ? source : scope.body;
  const ast = scopeProgram(scope, parse(body, parserOptions), { limits });

  // Every option but this function's own is the compiler's, so that one it does
  // not take is refused there rather than dropped here.
  const { runtime: _runtime, loader: _loader, file: _file, scope: _scope, dig: hostDig, ...compiler } = options ?? {};
  if ((hostDig as unknown) === 'given' || (hostDig !== undefined && typeof hostDig !== 'function' && typeof hostDig !== 'string')) throw new Error("The option dig is 'default', 'attributes' or a function: (value, name) => field");
  const given = typeof hostDig === 'function';
  const jsCode = compileToJavaScript(ast, { ...compiler, dig: given ? 'given' : hostDig });

  // Extract runtime dependencies
  const runtime = options?.runtime ?? {};

  // Build parameter list and argument list for dependency injection
  const paramNames = RUNTIME_DEPS.join(', ');
  const args = RUNTIME_DEPS.map(dep => runtime[dep]);

  // Create a function that injects all dependencies into scope
  // The compiled code is a function taking _ as input
  const factory = new Function(paramNames, `return ${jsCode};`);

  const compiled = factory(...args);
  if (!given) return compiled as T;
  // The dig is the one of this compile: the function still takes the input alone.
  const context = { dig: hostDig };
  return ((input: unknown) => compiled(input, context)) as T;
}
