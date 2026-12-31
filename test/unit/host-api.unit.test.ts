import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join, relative } from 'path';
import { DateTime, Duration, Interval } from 'luxon';
import { compile, loadProgram, hasNoExpression, readProgram } from '../../src/index';
import { nodeLoader } from '../../src/node';

/**
 * What a host that embeds Elo can reach.
 *
 * `compile()` is the entry point, and a feature it cannot reach is a feature
 * the CLIs have and embedders do not. Imports were such a feature: `compile()`
 * refused them with no way to say what to read from, so a host either did
 * without or reassembled the tail of `compile()` — the dependency-injection
 * list included — out of the library's internals.
 *
 * The filesystem loader lives behind a second entry point, `@enspirit/elo/node`:
 * the main one is bundled into a browser by the playground, where there are no
 * files to read.
 */

const runtime = { DateTime, Duration, Interval };

const FIXTURES = join(__dirname, '../../../test/fixtures/reference');

describe('compile - a source that imports', () => {
  it('compiles and runs the diamond, given a loader', () => {
    const file = join(FIXTURES, 'modules/diamond-a.elo');
    const run = compile<(input: unknown) => { a: string; label: string }>(
      readFileSync(file, 'utf-8'),
      { runtime, loader: nodeLoader(), file }
    );
    assert.deepStrictEqual(run(null), { a: 'helper', label: 'shared-helper' });
  });

  it('resolves a path against the working directory with no file', () => {
    const run = compile<(input: unknown) => unknown>(
      "import './test/fixtures/reference/modules/shared-helper' as s\ns.name",
      { runtime, loader: nodeLoader() }
    );
    assert.strictEqual(run(null), 'helper');
  });

  it('brings in a module type as well as a module value', () => {
    const file = join(FIXTURES, 'imports.elo');
    const run = compile<(input: unknown) => unknown>(
      "import { Age } from './modules/types'\n'30' |> Age",
      { runtime, loader: nodeLoader(), file }
    );
    assert.strictEqual(run(null), 30);
  });

  it('refuses an import when the host offers no loader', () => {
    assert.throws(
      () => compile("import './shared' as s\ns.twice(1)", { runtime }),
      /Cannot import '\.\/shared': this host has no module loader/
    );
  });

  it('says which module it could not read', () => {
    const file = join(FIXTURES, 'imports.elo');
    assert.throws(
      () => compile("import { x } from './modules/nope'\nx", { runtime, loader: nodeLoader(), file }),
      /Cannot import '\.\/modules\/nope': no module at .*modules\/nope\.elo/
    );
  });
});

describe('nodeLoader - the folder it is given', () => {
  let dir: string;
  let base: string;
  before(() => {
    dir = mkdtempSync(join(tmpdir(), 'elo-loader-'));
    base = join(dir, 'rules');
    mkdirSync(join(base, 'shared'), { recursive: true });
    mkdirSync(join(dir, 'rules-private'));
    writeFileSync(join(dir, 'secret.elo'), "let s = 'secret' in s");
    writeFileSync(join(dir, 'rules-private/secret.elo'), "let s = 'secret' in s");
    writeFileSync(join(base, 'main.elo'), "import './shared/up' as u\nu.n");
    writeFileSync(join(base, 'shared/up.elo'), "import '../number' as n\n{ n: n.n }");
    writeFileSync(join(base, 'number.elo'), '{ n: 1 }');
    writeFileSync(join(base, 'shared/out.elo'), "import '../../secret' as s\ns");
    symlinkSync(join(dir, 'secret.elo'), join(base, 'link.elo'));
    symlinkSync(dir, join(base, 'folder'));
    symlinkSync(join(base, 'number.elo'), join(base, 'inside.elo'));
    symlinkSync(base, join(dir, 'alias'));
  });
  after(() => rmSync(dir, { recursive: true }));

  const load = (source: string, folder = base, file?: string) =>
    compile<(input: unknown) => unknown>(source, { runtime, loader: nodeLoader(folder), file })(null);

  it('reads what is in it, `..` included', () => {
    assert.strictEqual(load("import './shared/up' as u\nu.n"), 1);
    assert.strictEqual(load("import '../number' as u\nu.n", base, join(base, 'shared/any.elo')), 1);
    assert.strictEqual(load(`import '${join(base, 'number')}' as u\nu.n`), 1);
    assert.strictEqual(load("import './inside' as u\nu.n"), 1);
  });

  it('takes a folder that is a link, or relative to the working directory', () => {
    assert.strictEqual(load("import './shared/up' as u\nu.n", join(dir, 'alias')), 1);
    assert.strictEqual(load("import './shared/up' as u\nu.n", relative(process.cwd(), base)), 1);
    assert.throws(() => load("import './nope' as u\nu", join(dir, 'alias')), /no module at/);
  });

  const outside: Record<string, () => string> = {
    'a relative path': () => '../secret',
    'a relative path to nothing': () => '../nothing',
    'a folder whose name starts the same': () => '../rules-private/secret',
    'an absolute path': () => join(dir, 'secret'),
    'a file that is a link': () => './link',
    'a folder that is a link': () => './folder/secret',
    'an import of a module': () => './shared/out',
  };
  for (const [name, path] of Object.entries(outside)) {
    it(`refuses ${name} that leaves it`, () => {
      assert.throws(() => load(`import '${path()}' as s\ns`), /Cannot import '.*': it is outside of the folder of this loader/);
    });
  }

  it('leaves every folder readable when it is given none', () => {
    const file = join(base, 'main.elo');
    const run = compile<(input: unknown) => unknown>("import '../secret' as s\ns", { runtime, loader: nodeLoader(), file });
    assert.strictEqual(run(null), 'secret');
  });

  it('refuses what is not a file, without waiting for it', { skip: process.platform === 'win32' }, () => {
    execFileSync('mkfifo', [join(base, 'pipe.elo')]);
    const child = `
      const { compile } = require('./dist/src/index.js'), { nodeLoader } = require('./dist/src/node.js');
      try { compile("import './pipe' as p\\np", { loader: nodeLoader(${JSON.stringify(base)}) }); }
      catch (e) { console.log(e.message); }`;
    const answer = execFileSync(process.execPath, ['-e', child], { timeout: 5000, encoding: 'utf-8', cwd: join(__dirname, '../../..') });
    assert.match(answer, /no module at/);
  });
});

describe('readProgram - one expression per line', () => {
  /**
   * The reading `--lines` serves, and the convention Elo's own corpus is
   * written in. A host that wants to run such a file has to split it, and
   * finding expression boundaries is a parser's job.
   */
  it('runs a file of per-line assertions, imports included', () => {
    const file = join(FIXTURES, 'imports-sharing.elo');
    const source = readFileSync(file, 'utf-8');
    const program = loadProgram(source, { loader: nodeLoader(), file });
    const lines = readProgram(program.body, true);

    let ran = 0;
    for (const line of lines) {
      if (hasNoExpression(line)) continue;
      const run = compile<(input: unknown) => unknown>(line, { runtime, scope: program, file });
      assert.strictEqual(run(null), true, line.trim());
      ran++;
    }
    // Counted from the fixture rather than written here: what this guards is
    // that the loop did not silently skip lines, and a fixture the corpus
    // keeps growing should not have to come back and edit a number.
    const expected = source.split('\n').filter((l) => l.startsWith('assert')).length;
    assert.ok(expected > 0, 'the fixture has assertions to run');
    assert.strictEqual(ran, expected, 'every assertion of the fixture ran');
  });

  it('keeps one entry per line of the source, blanks included', () => {
    // One line of source gives one line of emitted code, which is what the
    // fixture corpus is checked against.
    const body = "1 + 1\n\n# a comment\n2 + 2\n";
    assert.deepStrictEqual(readProgram(body, true), ['1 + 1', '', '', '2 + 2', '']);
  });

  it('reads the whole source as one expression without it', () => {
    const body = '{\n  a: 1\n}';
    assert.deepStrictEqual(readProgram(body), [body]);
  });

  it('reads nothing out of a source that holds no expression', () => {
    assert.deepStrictEqual(readProgram('\n# types only\n'), []);
  });
});
