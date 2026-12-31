#!/usr/bin/env node

import { Limits, limitFromText } from './limits';
import { timezoneOf } from './compilers/_validate';
import { readFileSync } from 'fs';
import { parse, TRAILING_INPUT } from './parser';
import { isLocated } from './ast';
import { loadProgram, scopeProgram, hasNoExpression, readProgram } from './modules';
import type { LoadedProgram } from './modules';
import { nodeLoader } from './node-loader';
import { compileToJavaScriptWithMeta } from './compilers/javascript';
import { DateTime, Duration, Interval } from 'luxon';
import { defaultFormats, getFormat } from './formats';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const pkg = require('../../package.json');

type InputFormat = 'json' | 'csv' | 'elo';
type OutputFormat = 'json' | 'elo' | 'csv';

interface Options {
  /** The limits of the compiler given with --limit. */
  limits?: Partial<Limits>;
  /** The timezone of the program given with --timezone; the host's by default. */
  timezone?: string;
  expression?: string;
  inputFile?: string;
  /** Input data to pass as _: the text itself, which never names a file. */
  inputData?: string;
  /** The file to read the input data from. */
  dataFile?: string;
  /** Read input data from stdin */
  stdinData?: boolean;
  /** Input data format (json or csv, default: auto-detect or json) */
  inputFormat?: InputFormat;
  /** Output format (json, elo, or csv, default: json) */
  outputFormat?: OutputFormat;
  /**
   * If true, read the source as one expression per line rather than as one
   * program, printing one result per line.
   */
  lines?: boolean;
}

function parseArgs(args: string[]): Options {
  const options: Options = {};

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];

    switch (arg) {
      case '-e':
      case '--expression':
        options.expression = args[++i];
        break;

      case '-d':
      case '--data':
        options.inputData = args[++i];
        break;

      case '--data-file':
        options.dataFile = args[++i];
        if (!options.dataFile) {
          console.error('Error: --data-file needs a path');
          process.exit(1);
        }
        break;

      case '--stdin':
        options.stdinData = true;
        break;

      case '-f':
      case '--input-format':
        options.inputFormat = args[++i] as InputFormat;
        if (options.inputFormat !== 'json' && options.inputFormat !== 'csv' && options.inputFormat !== 'elo') {
          console.error(`Invalid input format: ${options.inputFormat}. Use 'json', 'csv', or 'elo'.`);
          process.exit(1);
        }
        break;

      case '-o':
      case '--output-format':
        options.outputFormat = args[++i] as OutputFormat;
        if (options.outputFormat !== 'json' && options.outputFormat !== 'elo' && options.outputFormat !== 'csv') {
          console.error(`Invalid output format: ${options.outputFormat}. Use 'json', 'elo', or 'csv'.`);
          process.exit(1);
        }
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

      case '--lines':
        options.lines = true;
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
        // Read expression from stdin
        options.inputFile = '-';
        break;

      default:
        // If it doesn't start with -, treat it as input file
        if (arg.startsWith('-')) {
          console.error(`Unknown option: ${arg}`);
          process.exit(1);
        } else if (!options.inputFile && !options.expression) {
          options.inputFile = arg;
        } else {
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
Elo Evaluator (elo) v${pkg.version} - Evaluate Elo expressions

Usage:
  elo [options] [input-file]

Options:
  -e, --expression <expr>   Expression to evaluate (like ruby -e)
  -d, --data <data>         Input data for _ variable, as text
  --data-file <path>        Read input data from a file. One that ends in .csv is
                            read as CSV unless -f says otherwise
  --stdin                   Read input data from stdin
  -f, --input-format <fmt>  Input data format: json (default), csv, or elo
  -o, --output-format <fmt> Output format: json (default), elo, or csv
  --lines                   Evaluate each line as its own expression, instead
                            of the whole source as one program
  --timezone <name>         The timezone of the program, such as Europe/Brussels
                            (default: the one of the host). NOW and TODAY are
                            read in it, and dates that say another are
                            converted to it
  --limit <name>=<number>   Change a limit of the compiler (see eloc --help)
  -v, --version             Show version number
  -h, --help                Show this help message

Examples:
  # Evaluate a simple expression
  elo -e "2 + 3 * 4"

  # Evaluate with JSON input data
  elo -e "_.x + _.y" -d '{"x": 1, "y": 2}'

  # Evaluate with CSV input data
  elo -e "map(_, fn(r ~> r.name))" --data-file data.csv

  # Output as Elo code
  elo -e "{a: 1, b: 2}" -o elo

  # Output as CSV
  elo -e "[{name: 'Alice', age: 30}]" -o csv

  # Evaluate with input data from a file
  elo -e "_.name" --data-file data.json

  # Evaluate from .elo file
  elo program.elo

  # Evaluate a file of one-line expressions, one result per line
  elo expressions.elo --lines

  # Pipe data through stdin
  echo '{"x": 10}' | elo -e "_.x * 2" --stdin

  # Read expression from stdin
  echo "2 + 3" | elo -
`);
}

/** The text of the input and its format, or nothing when the program is given none. */
function readData(options: Options): { text: string; format: InputFormat } | undefined {
  const { inputData, dataFile, stdinData, inputFormat } = options;
  if (dataFile !== undefined && (inputData !== undefined || stdinData)) {
    throw new Error('only one of --data, --data-file and --stdin gives the input');
  }
  if (stdinData) return { text: readFileSync(0, 'utf-8'), format: inputFormat ?? 'json' };

  if (dataFile !== undefined) {
    // An Elo file is a program, which reading the data would run: it is asked for.
    if (!inputFormat && dataFile.endsWith('.elo')) {
      throw new Error(`${dataFile} is an Elo program: add -f elo to run it and take its answer as the input`);
    }
    return { text: readFileSync(dataFile, 'utf-8'), format: inputFormat ?? (dataFile.endsWith('.csv') ? 'csv' : 'json') };
  }
  if (!inputData) return undefined;
  // It was the name of a file until 2.0. The data may come from someone else than
  // the author of the command, so it cannot choose what is read.
  if (inputData.startsWith('@')) {
    throw new Error('-d takes the data itself. To read it from a file, write --data-file <path>');
  }
  return { text: inputData, format: inputFormat ?? 'json' };
}

/** The file a source came from, for a diagnostic to name. */
function fileOf(options: Options): string | undefined {
  return options.inputFile && options.inputFile !== '-' ? options.inputFile : undefined;
}

/**
 * Compile and evaluate a single Elo expression, under what the file's header
 * declares — its imports and its type prelude, if any.
 */
function evaluate(
  source: string,
  inputValue: unknown,
  scope?: LoadedProgram,
  where: { file?: string; firstLine?: number; limits?: Partial<Limits>; timezone?: string } = {}
): unknown {
  // Positions are recorded so that a refusal says which line of which file it
  // is about, which is the only thing an author can act on.
  const ast = scopeProgram(scope, parse(source, { locations: true, ...where }), where);
  const result = compileToJavaScriptWithMeta(ast, { limits: where.limits, timezone: where.timezone });

  // Create function with luxon DateTime, Duration, and Interval in scope
  // The compiled code is always a function that takes _ as input
  const execFn = new Function('DateTime', 'Duration', 'Interval', `return ${result.code}`);
  const fn = execFn(DateTime, Duration, Interval);

  return fn(inputValue);
}

function main() {
  const args = process.argv.slice(2);

  if (args.length === 0) {
    printHelp();
    process.exit(0);
  }

  const options = parseArgs(args);

  // Use default formats (can be extended by users in programmatic usage)
  const formats = defaultFormats;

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
  // and one expression whose newlines mean nothing. A program that declares
  // types and nothing else evaluates to nothing. A module path is resolved
  // against the file that imported it; with -e or stdin, against the working
  // directory.
  let scope: LoadedProgram | undefined;
  let sources: string[];
  try {
    scope = loadProgram(source, {
      loader: nodeLoader(),
      file: fileOf(options),
      locations: true,
      limits: options.limits,
    });
    sources = readProgram(scope.body, options.lines);
  } catch (error) {
    console.error(`Error: ${error}`);
    process.exit(1);
  }

  // Get input data
  let inputValue: unknown = null;
  let data: ReturnType<typeof readData>;
  try {
    data = readData(options);
  } catch (error) {
    console.error(`Error reading the input: ${error instanceof Error ? error.message : error}`);
    process.exit(1);
  }
  try {
    if (data) inputValue = getFormat(formats, data.format).parse(data.text);
  } catch (error) {
    console.error(`Error parsing input ${data!.format.toUpperCase()}: ${error}`);
    process.exit(1);
  }

  // Evaluate each expression
  const outputFormat = options.outputFormat || 'json';
  const outputAdapter = getFormat(formats, outputFormat);
  const outputs: string[] = [];
  for (let i = 0; i < sources.length; i++) {
    const source = sources[i];

    // Skip blank lines and comment-only sources
    if (hasNoExpression(source)) {
      continue;
    }

    try {
      // Not trimmed: the lexer skips leading whitespace itself, and keeping it
      // means a reported column matches the column in the file.
      const result = evaluate(source, inputValue, scope, {
        file: fileOf(options),
        firstLine: options.lines ? i + 1 : 1,
        limits: options.limits,
        timezone: options.timezone,
      });
      outputs.push(outputAdapter.serialize(result));
    } catch (error) {
      // Every compile-time refusal carries its own line and column; a runtime
      // one does not yet, and a line read on its own has to be told which.
      console.error(options.lines && !isLocated(error) ? `Error on line ${i + 1}: ${error}` : `Error: ${error}`);
      if (!options.lines && String(error).includes(TRAILING_INPUT)) {
        console.error(
          'hint: a source is one expression, newlines included. Pass --lines to ' +
          'read it as one expression per line instead.'
        );
      }
      process.exit(1);
    }
  }

  // Output results
  console.log(outputs.join('\n'));
}

main();
