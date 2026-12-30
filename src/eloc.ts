#!/usr/bin/env node

import { DEFAULT_LIMITS, LIMIT_NAMES, Limits, limitFromText } from './limits';
import { timezoneOf } from './compilers/_validate';
import { readFileSync, writeFileSync } from 'fs';
import { parse, parseTypeExpr, TRAILING_INPUT } from './parser';
import { loadProgram, scopeProgram, hasNoExpression, readProgram } from './modules';
import type { LoadedProgram } from './modules';
import { nodeLoader } from './node-loader';
import type { TypeExpr } from './ast';
import { compileToRubyWithMeta } from './compilers/ruby';
import { compileToJavaScriptWithMeta } from './compilers/javascript';
import { compileToSQLWithMeta } from './compilers/sql';
import { compileToPythonWithMeta } from './compilers/python';
import { getPrelude, isPreludePrependable, Target as PreludeTarget } from './preludes';
import { typecheckWithAnnotations, formatDiagnostic, TypeAnnotations } from './typecheck';
import type { Expr } from './ast';
import { isLocated } from './ast';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const pkg = require('../../package.json');

type Target = 'ruby' | 'js' | 'sql' | 'python';

// Map CLI target names to prelude target names
function toPreludeTarget(target: Target): PreludeTarget {
  if (target === 'js') return 'javascript';
  return target;
}

interface Options {
  expression?: string;
  inputFile?: string;
  outputFile?: string;
  target: Target;
  prelude?: boolean;
  preludeOnly?: boolean;
  /** If true, output self-executing code (calls function with null/nil) */
  execute?: boolean;
  /** If true, strip guard/check assertions from output */
  stripGuards?: boolean;
  /**
   * If true, read the source as one expression per line rather than as one
   * program. The fixture corpus is written that way: one line of source, one
   * line of emitted code, so the two can be compared and executed line-wise.
   */
  lines?: boolean;
  /** If true, report static type diagnostics to stderr */
  typecheck?: boolean;
  /** If true, also require every call to be fully typed (implies typecheck) */
  strict?: boolean;
  /** Elo type expression declaring the shape of the input `_` */
  inputType?: string;
  /**
   * If true, compile with the checker's types (implies typecheck).
   *
   * What the author declared, the emitter gets to use: a field of a declared
   * schema becomes a typed operation instead of a runtime dispatcher.
   */
  optimize?: boolean;
  forceDynamic?: boolean;
  /** SQL: the columns of the host's query, given with --columns. */
  columns?: string[];
  /** The limits of the compiler given with --limit. */
  limits?: Partial<Limits>;
  /** The timezone of the program given with --timezone; the host's by default. */
  timezone?: string;
}

function parseArgs(args: string[]): Options {
  const options: Options = {
    target: 'js'        // default target
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];

    switch (arg) {
      case '-e':
      case '--expression':
        options.expression = args[++i];
        break;

      case '-f':
      case '--file':
        options.outputFile = args[++i];
        break;

      case '-t':
      case '--target':
        const target = args[++i];
        if (target !== 'ruby' && target !== 'js' && target !== 'sql' && target !== 'python') {
          console.error(`Invalid target: ${target}. Must be one of: ruby, js, sql, python`);
          process.exit(1);
        }
        options.target = target;
        break;

      case '-p':
      case '--prelude':
        options.prelude = true;
        break;

      case '--prelude-only':
        options.preludeOnly = true;
        break;

      case '-x':
      case '--execute':
        options.execute = true;
        break;

      case '--strip-guards':
        options.stripGuards = true;
        break;

      case '--lines':
        options.lines = true;
        break;

      case '--typecheck':
        options.typecheck = true;
        break;

      case '--strict':
        // Strict without checking would have nothing to be strict about.
        options.strict = true;
        options.typecheck = true;
        break;

      case '--timezone':
        try {
          options.timezone = timezoneOf(args[++i] ?? '');
        } catch (error) {
          console.error(`Error: ${error instanceof Error ? error.message : error}`);
          process.exit(1);
        }
        break;

      case '--limit':
        try {
          options.limits = limitFromText(args[++i] ?? '', options.limits);
        } catch (error) {
          console.error(`Error: ${error instanceof Error ? error.message : error}`);
          process.exit(1);
        }
        break;

      case '--force-dynamic':
        options.forceDynamic = true;
        break;

      case '--optimize':
        // One pass over the AST serves both: there is no point annotating from
        // a checker run whose diagnostics nobody looked at.
        options.optimize = true;
        options.typecheck = true;
        break;

      case '--columns':
        options.columns = (args[++i] ?? '').split(',').map(name => name.trim()).filter(name => name !== '');
        break;

      case '--input-type':
        options.inputType = args[++i];
        options.typecheck = true;
        break;

      case '-h':
      case '--help':
        printHelp();
        process.exit(0);
        break;

      case '-v':
      case '--version':
        console.log(`Elo ${pkg.version}`);
        process.exit(0);
        break;

      case '-':
        // Read from stdin
        options.inputFile = '-';
        break;

      default:
        // If it doesn't start with -, treat it as input file
        if (!arg.startsWith('-') && !options.inputFile && !options.expression) {
          options.inputFile = arg;
        } else if (!arg.startsWith('-')) {
          console.error(`Unknown argument: ${arg}`);
          printHelp();
          process.exit(1);
        }
    }
  }

  return options;
}

function printHelp() {
  console.log(`
Elo Compiler (eloc) v${pkg.version} - Compile Elo expressions to Ruby, JavaScript, or SQL

Usage:
  eloc [options] [input-file]

Options:
  -e, --expression <expr>   Expression to compile (like ruby -e)
  -t, --target <lang>       Target language: ruby, js (default), sql, python
  -x, --execute             Output self-executing code (calls function with null/nil)
  -p, --prelude             Include necessary library imports/requires
                            (not for sql: install its prelude in the database)
  --prelude-only            Output only the prelude (no expression needed).
                            For sql, the runtime helpers to install once:
                            eloc --prelude-only -t sql | psql "$DATABASE_URL"
  --strip-guards            Strip guard/check assertions from output
  --lines                   Compile each line as its own expression, instead
                            of the whole source as one program
  --typecheck               Report static type errors to stderr, and exit
                            non-zero if any were found
  --strict                  With --typecheck, also report anything the checker
                            cannot type (implies --typecheck)
  --columns <a,b,c>         With -t sql: the columns of the query the expression
                            is put in. Any other name the program does not
                            bind is refused, where PostgreSQL would read the
                            name of a table as its whole row
  --input-type <type>       Declare the type of the input _, as an Elo type
                            expression (implies --typecheck)
  --optimize                Compile with the checker's types, so a declared
                            field or coerced value gets a typed operation
                            instead of a runtime dispatcher. Refuses to
                            annotate a program the checker reported on
                            (implies --typecheck)
  --force-dynamic           The opposite of --optimize: compile as though no
                            operand type were known, so every call takes the
                            runtime dispatcher. The two must answer the same;
                            a difference between them is a bug in Elo
  --timezone <name>         The timezone of the program, such as Europe/Brussels
                            (default: the one of the host). NOW and TODAY are
                            read in it, and dates that say another are
                            converted to it
  --limit <name>=<number>   Change a limit of the compiler, which refuses a
                            program past any of them. May be given more than
                            once. Defaults: ${LIMIT_NAMES.map(name => `${name}=${DEFAULT_LIMITS[name]}`).join(',\n                            ')}
  -f, --file <path>         Output to file instead of stdout
  -v, --version             Show version number
  -h, --help                Show this help message

Examples:
  # Compile expression to JavaScript (default)
  eloc -e "2 + 3 * 4"

  # Compile expression to Ruby
  eloc -e "2 + 3 * 4" -t ruby

  # Compile expression to SQL
  eloc -e "2 + 3 * 4" -t sql

  # Compile with prelude (includes required libraries)
  eloc -e "NOW + PT2H" -t ruby -p

  # Compile from file
  eloc input.elo -t ruby

  # Compile to file
  eloc -e "2 + 3" -t ruby -f output.rb

  # Compile file to file
  eloc input.elo -t js -f output.js

  # Compile from stdin
  echo "2 + 3 * 4" | eloc -
  cat input.elo | eloc - -t ruby

  # Report type errors (compiles anyway, exits non-zero)
  eloc --typecheck -e "'hello' - 5"

  # Check against a declared input shape
  eloc --input-type '{ total: Int }' -e "upper(_.total)"

For evaluating expressions, use the 'elo' command instead.
`);
}

interface CompileOptions {
  includePrelude?: boolean;
  execute?: boolean;
  stripGuards?: boolean;
  /** The AST the checker walked, when its annotations are being reused. */
  ast?: Expr;
  /** The checker's types, keyed on the nodes of `ast`. */
  types?: TypeAnnotations;
  /** Dispatch every call as though no operand type were known. */
  forceDynamic?: boolean;
  /** SQL: the columns of the host's query, which a free name must be one of. */
  columns?: string[];
  /** What the file's header declares — its imports and type prelude — which scopes every line. */
  scope?: LoadedProgram;
  /** The file the source came from, so a refusal in it names the file. */
  file?: string;
  /** Which line of that file the source starts on. */
  firstLine?: number;
  limits?: Partial<Limits>;
  /** The timezone of the program given with --timezone; the host's by default. */
  timezone?: string;
}

function compile(source: string, target: Target, options: CompileOptions = {}): string {
  const { includePrelude = false, execute = false, stripGuards = false, types, forceDynamic, limits, columns, timezone } = options;
  // Reuse the checker's tree when there is one: the annotations are keyed on
  // node identity, so a second parse would produce a map that matches nothing.
  // Positions are recorded on the compile path too, and not only under
  // --typecheck: every refusal below here reports the line and column it is
  // about, which is the whole reason to pay for them.
  const ast = options.ast ?? scopeProgram(
    options.scope,
    parse(source, { locations: true, file: options.file, firstLine: options.firstLine, limits }),
    { limits }
  );

  let code: string;
  switch (target) {
    case 'ruby': {
      const result = compileToRubyWithMeta(ast, { execute, stripGuards, types, forceDynamic, limits, timezone });
      code = result.code;
      break;
    }
    case 'js': {
      const result = compileToJavaScriptWithMeta(ast, { execute, stripGuards, types, forceDynamic, limits, timezone });
      code = result.code;
      break;
    }
    case 'sql': {
      // SQL doesn't support execute option (no function wrapping)
      // and guards already throw an error, so stripGuards is not needed
      const result = compileToSQLWithMeta(ast, { types, forceDynamic, limits, columns, timezone });
      code = result.code;
      break;
    }
    case 'python': {
      const result = compileToPythonWithMeta(ast, { execute, stripGuards, types, forceDynamic, limits, timezone });
      code = result.code;
      break;
    }
  }

  // SQL's prelude is installed in the database, never prepended; `main`
  // refuses `-p` for it, so this stays a prepend-only path.
  if (includePrelude && isPreludePrependable(toPreludeTarget(target))) {
    const preludeContent = getPrelude(toPreludeTarget(target), { limits });
    if (preludeContent) {
      code = `${preludeContent}\n\n${code}`;
    }
  }

  return code;
}

/** The file a source came from, for a diagnostic to name. */
function fileOf(options: Options): string | undefined {
  return options.inputFile && options.inputFile !== '-' ? options.inputFile : undefined;
}

/**
 * Point at `--lines` when a source turns out to hold more than one
 * expression, which is what a file written in the fixture convention looks
 * like to a compiler expecting one program.
 */
function hintAboutLines(error: unknown, options: Options): void {
  if (options.lines || !String(error).includes(TRAILING_INPUT)) return;
  console.error(
    'hint: a source is one expression, newlines included. Pass --lines to ' +
    'read it as one expression per line instead.'
  );
}

function main() {
  const args = process.argv.slice(2);

  if (args.length === 0) {
    printHelp();
    process.exit(0);
  }

  const options = parseArgs(args);

  // Handle --prelude-only: just output the prelude and exit
  if (options.preludeOnly) {
    const prelude = getPrelude(toPreludeTarget(options.target), { limits: options.limits });
    console.log(prelude);
    return;
  }

  // `-p` means "prepend the prelude", which SQL cannot do: its prelude is a
  // set of CREATE OR REPLACE FUNCTION statements, and a pure SQL expression
  // has nowhere to define a function. Prepending them would emit something no
  // host can run, so say what to do instead rather than emit it.
  if (options.prelude && !isPreludePrependable(toPreludeTarget(options.target))) {
    console.error(
      "eloc: -t sql has no prependable prelude: its runtime helpers are " +
      "CREATE OR REPLACE FUNCTION statements that a SQL expression cannot " +
      "define.\n" +
      "Install them in the database once, then compile without -p:\n" +
      "  eloc --prelude-only -t sql | psql \"$DATABASE_URL\""
    );
    process.exit(1);
  }

  // Get the source
  let source: string;
  if (options.expression) {
    source = options.expression;
  } else if (options.inputFile) {
    try {
      // Use file descriptor 0 for stdin when input is '-'
      source = options.inputFile === '-'
        ? readFileSync(0, 'utf-8')
        : readFileSync(options.inputFile, 'utf-8');
    } catch (error) {
      console.error(`Error reading ${options.inputFile === '-' ? 'stdin' : `file ${options.inputFile}`}: ${error}`);
      process.exit(1);
    }
  } else {
    console.error('Error: Must provide either -e <expression>, an input file, or - for stdin');
    printHelp();
    process.exit(1);
  }

  // The source is one program: a header — its imports, then its type prelude —
  // and one expression whose newlines mean nothing. The header is lifted off
  // the top and resolved, so that the expression can be read on its own, and so
  // that a program which declares types and nothing else is accepted and
  // compiles to nothing. A module path is resolved against the file that
  // imported it; with -e or stdin, against the working directory.
  let scope: LoadedProgram | undefined;
  let sources: string[];
  try {
    scope = loadProgram(source, {
      loader: nodeLoader(),
      file: fileOf(options),
      // An inlined module keeps the locations of its own file, so a diagnostic
      // about it says which file its line and column are in.
      locations: true,
      limits: options.limits,
    });
    sources = readProgram(scope.body, options.lines);
  } catch (error) {
    console.error(`Compilation error: ${error}`);
    process.exit(1);
  }

  // Type-check before compiling, so a type error is reported even when
  // compilation then fails for the same reason on some targets.
  let typeErrorsFound = false;
  let checked: CheckedSource[] = [];
  if (options.typecheck) {
    const result = reportTypeDiagnostics(sources, options, scope);
    typeErrorsFound = result.found;
    checked = result.checked;
  }

  // Compile each expression
  let results: string[];
  try {
    results = sources.map((source, index) => {
      try {
        // Skip blank lines and comment-only sources
        if (hasNoExpression(source)) {
          return '';
        }
        // Not trimmed: the lexer skips leading whitespace itself, and keeping
        // it means a reported line and column match the ones in the file.
        return compile(source, options.target, {
          includePrelude: index === 0 && options.prelude,
          execute: options.execute,
          stripGuards: options.stripGuards,
          scope,
          file: fileOf(options),
          firstLine: options.lines ? index + 1 : 1,
          // The annotations are keyed on AST node identity, so they only mean
          // anything against the tree the checker walked.
          forceDynamic: options.forceDynamic,
          limits: options.limits,
          timezone: options.timezone,
          columns: options.columns,
          ...(options.optimize ? checked[index] : {}),
        });
      } catch (error) {
        // The line is in the message already when the refusal knows where it
        // happened, which is everything but a refusal about the whole source.
        throw options.lines && !isLocated(error) ? new Error(`Line ${index + 1}: ${error}`) : error;
      }
    });
  } catch (error) {
    console.error(`Compilation error: ${error}`);
    hintAboutLines(error, options);
    process.exit(1);
  }

  // Join lines with newlines
  const output = results.join('\n');

  // Output the result
  if (options.outputFile) {
    try {
      // Only add trailing newline if output doesn't already end with one
      const finalOutput = output.endsWith('\n') ? output : output + '\n';
      writeFileSync(options.outputFile, finalOutput, 'utf-8');
      console.error(`Compiled to ${options.outputFile}`);
    } catch (error) {
      console.error(`Error writing file ${options.outputFile}: ${error}`);
      process.exit(1);
    }
  } else {
    console.log(output);
  }

  // Type errors do not withhold the output — the emitted code is the same
  // whether or not the checker ran — but they do make the run fail, so a build
  // step or a host saving a formula can act on them.
  if (typeErrorsFound) {
    process.exit(1);
  }
}

/** A source line the checker walked, and what it found for its nodes. */
interface CheckedSource {
  ast?: Expr;
  types?: TypeAnnotations;
}

/**
 * Report type diagnostics for every source line to stderr.
 *
 * Also returns, per line, the tree the checker walked and the types it found,
 * so `--optimize` can compile from that single pass. A line the checker
 * reported on comes back with no annotations — `typecheckWithAnnotations`
 * refuses them — so the emission falls back to what it would have been, and
 * the non-zero exit says why.
 */
function reportTypeDiagnostics(
  sources: string[],
  options: Options,
  scope?: LoadedProgram
): { found: boolean; checked: CheckedSource[] } {
  // A bare name is a column reference in SQL, so undefined variables are
  // legitimate there and the checker must not be stricter than the compiler.
  const allowUndefinedVariables = options.target === 'sql';
  const multiLine = sources.length > 1;
  let found = false;

  let inputType: TypeExpr | undefined;
  if (options.inputType !== undefined) {
    try {
      inputType = parseTypeExpr(options.inputType, { limits: options.limits });
    } catch (error) {
      console.error(`Invalid --input-type: ${error}`);
      process.exit(1);
    }
  }

  const checked: CheckedSource[] = sources.map(() => ({}));

  sources.forEach((source, index) => {
    if (hasNoExpression(source)) return;
    let diagnostics;
    try {
      // Locations are opt-in at parse time, and this is exactly what they are
      // for: a diagnostic the author can act on points at a column.
      // `firstLine` is what makes a line number count from the top of the file
      // rather than from the top of the line this read on its own.
      const ast = scopeProgram(scope, parse(source, { locations: true, firstLine: index + 1, limits: options.limits }), options);
      const result = typecheckWithAnnotations(ast, {
        allowUndefinedVariables,
        strict: options.strict,
        inputType,
        limits: options.limits,
      });
      diagnostics = result.diagnostics;
      checked[index] = { ast, types: result.types };
    } catch {
      // A parse error is not the checker's business; compilation below will
      // report it with its own message.
      return;
    }
    for (const diagnostic of diagnostics) {
      found = true;
      const formatted = formatDiagnostic(diagnostic);
      // A diagnostic with no position of its own is the only one that still
      // needs its line said out loud.
      console.error(multiLine && !diagnostic.loc ? `${index + 1}: ${formatted}` : formatted);
    }
  });

  // Saying it out loud: without this, `--optimize` on a reported program would
  // silently emit exactly what it emits without the flag.
  if (found && options.optimize) {
    console.error(
      'error: --optimize will not compile from the types of a program the ' +
      'checker reported on; the output above is unannotated [optimize-refused]'
    );
  }

  return { found, checked };
}

main();
