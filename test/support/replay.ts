import assert from 'node:assert';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import ts from 'typescript';

function repoRoot(): string {
  let dir = __dirname;
  while (!existsSync(join(dir, 'package.json'))) {
    const up = dirname(dir);
    if (up === dir) throw new Error('could not locate the repository root');
    dir = up;
  }
  return dir;
}

/**
 * Type-check each snippet as the body of an emitter that returns `type`, after
 * the lines of `header` (imports and declarations, one per line), and collect
 * what TypeScript says of each. This is how a replay shows that a line no
 * longer builds: by asking the compiler that builds Elo.
 */
export function typecheckSnippets(type: string, header: string[], snippets: string[]): string[][] {
  const root = repoRoot();
  const virtual = join(root, 'test/unit/__replay_snippets__.ts');
  const lines = [...header, ...snippets.map((snippet, i) => `export function snippet${i}(): ${type} { ${snippet} }`)];
  const source = lines.join('\n');

  const options: ts.CompilerOptions = {
    strict: true, noEmit: true, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS,
    moduleResolution: ts.ModuleResolutionKind.Node10, esModuleInterop: true, skipLibCheck: true, types: ['node'],
  };
  const host = ts.createCompilerHost(options);
  const { getSourceFile, fileExists, readFile } = host;
  host.fileExists = file => file === virtual || fileExists.call(host, file);
  host.readFile = file => (file === virtual ? source : readFile.call(host, file));
  host.getSourceFile = (file, languageVersion, ...rest) =>
    file === virtual
      ? ts.createSourceFile(file, source, languageVersion, true)
      : getSourceFile.call(host, file, languageVersion, ...rest);

  const program = ts.createProgram([virtual], options, host);
  const file = program.getSourceFile(virtual)!;
  const found: string[][] = snippets.map(() => []);
  for (const diagnostic of ts.getPreEmitDiagnostics(program, file)) {
    const line = file.getLineAndCharacterOfPosition(diagnostic.start ?? 0).line - header.length;
    assert.ok(line >= 0, `the snippet header does not build: ${ts.flattenDiagnosticMessageText(diagnostic.messageText, ' ')}`);
    found[line].push(ts.flattenDiagnosticMessageText(diagnostic.messageText, ' '));
  }
  return found;
}

