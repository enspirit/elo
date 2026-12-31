/**
 * What runs in the sandbox: everything that reads a program of a visitor.
 * It is asked for one thing at a time and answers with text, see `sandbox.ts`.
 */
import { DateTime, Duration, Interval } from 'luxon';
import * as prettier from 'prettier/standalone';
import * as babel from 'prettier/plugins/babel';
import * as estree from 'prettier/plugins/estree';
import { formatDialect, postgresql } from 'sql-formatter';
import {
  parse,
  compileToRuby,
  compileToJavaScript,
  compileToSQL,
  compileToPython,
  getPrelude,
  isPreludePrependable,
  defaultFormats,
  getFormat,
} from '@enspirit/elo';
import { formatRuby } from './format-ruby';

// The compiled code finds luxon in the globals
Object.assign(globalThis, { DateTime, Duration, Interval });

export type TargetLanguage = 'ruby' | 'javascript' | 'sql' | 'python';

export type Request =
  | { kind: 'compile'; program: string; language: TargetLanguage; pretty: boolean; prelude: boolean }
  | { kind: 'run'; program: string; input: string; inputFormat: string; outputFormat: string };

export type Answer = { ok: boolean; text: string };

const COMPILERS = {
  ruby: compileToRuby,
  javascript: compileToJavaScript,
  sql: compileToSQL,
  python: compileToPython,
};

async function format(code: string, language: TargetLanguage): Promise<string> {
  try {
    switch (language) {
      case 'javascript': {
        const options = { parser: 'babel', plugins: [babel, estree as any], printWidth: 60 };
        return (await prettier.format(code, options)).trimEnd();
      }
      case 'sql':
        return formatDialect(code, { dialect: postgresql, tabWidth: 2, keywordCase: 'upper' });
      case 'ruby':
        return formatRuby(code);
      case 'python':
        return code;
    }
  } catch {
    return code; // Not formatted is better than not shown
  }
}

async function compile(request: Request & { kind: 'compile' }): Promise<string> {
  const { language } = request;
  const compiled = COMPILERS[language](parse(request.program));
  const code = request.pretty ? await format(compiled, language) : compiled;
  if (!request.prelude) return code;

  // SQL's prelude is a set of CREATE OR REPLACE FUNCTION statements installed
  // in the database once, not prepended to the expression — same rule as
  // `eloc -p`, which refuses for SQL. Showing where it goes beats pasting it here.
  if (!isPreludePrependable(language)) {
    return `-- The SQL prelude is installed in the database, not prepended:\n` +
      `--   eloc --prelude-only -t sql | psql "$DATABASE_URL"\n\n${code}`;
  }
  const prelude = getPrelude(language);
  return prelude ? `${prelude}\n\n${code}` : code;
}

function run(request: Request & { kind: 'run' }): string {
  const code = compileToJavaScript(parse(request.program));
  let input: unknown = null;
  if (request.input.trim()) {
    try {
      input = getFormat(defaultFormats, request.inputFormat).parse(request.input.trim());
    } catch {
      throw new Error(`Invalid ${request.inputFormat.toUpperCase()} in input data`);
    }
  }
  const answer = (0, eval)(code)(input);
  return request.outputFormat === 'json'
    ? JSON.stringify(answer, null, 2) // Easier to read than what the format writes
    : getFormat(defaultFormats, request.outputFormat).serialize(answer);
}

self.onmessage = (opening) => {
  const port = opening.ports[0];
  port.onmessage = async ({ data: request }: MessageEvent<Request>) => {
    let answer: Answer;
    try {
      answer = { ok: true, text: request.kind === 'compile' ? await compile(request) : run(request) };
    } catch (error) {
      answer = { ok: false, text: error instanceof Error ? error.message : String(error) };
    }
    port.postMessage(answer);
  };
  port.postMessage('ready');
};
