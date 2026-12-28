import { describe, it } from 'node:test';
import assert from 'node:assert';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { Code, codeKit } from '../../src/compilers/code';
import * as sql from '../../src/compilers/sql-code';
import * as js from '../../src/compilers/js-code';
import * as rb from '../../src/compilers/ruby-code';
import * as py from '../../src/compilers/python-code';

/**
 * What every target's code file is held to.
 *
 * A compiler that builds its code from constructors cannot write what has no
 * constructor. That is only worth something if the constructors themselves
 * cannot be talked into writing text, and if nothing goes round them. Both are
 * the same question on every target, so they are asked here once, of all of
 * them. A target added to `TARGETS` is checked like the others; a target that
 * emits text has no place in it yet.
 */

function repoRoot(): string {
  let dir = __dirname;
  while (!existsSync(join(dir, 'package.json'))) {
    const up = dirname(dir);
    if (up === dir) throw new Error('could not locate the repository root');
    dir = up;
  }
  return dir;
}

const read = (path: string) => readFileSync(join(repoRoot(), path), 'utf-8');

interface Target {
  name: string;
  /** Everything the target's code file exports. */
  constructors: Record<string, unknown>;
  /** The files that emit for this target, which must hold no code as text. */
  emitters: string[];
  /** How many times the emitters may turn code into text: the way out. */
  exits: Record<string, number>;
  /** A string that is an attack when it is read as code. */
  hostile: string;
  /** Words of `hostile` that must never be left outside a literal. */
  marks: string[];
  /** A piece of emitted code with its literals emptied: what is left is code. */
  codeOf(text: string): string;
  /** Operands a constructor may want in the positions that are not attacked. */
  fillers(x: Code<string>): unknown[];
  textOf(made: unknown): string;
}

const TARGETS: Target[] = [
  {
    name: 'sql',
    constructors: sql,
    emitters: ['src/bindings/sql.ts', 'src/compilers/sql.ts'],
    exits: { 'src/bindings/sql.ts': 0, 'src/compilers/sql.ts': 1 },
    hostile: `x'); SELECT pg_read_file('/etc/passwd') --`,
    marks: ['pg_read_file', '--'],
    codeOf: text => text.replace(/E?'(?:[^'\\]|''|\\.)*'/g, "''").replace(/"(?:[^"]|"")*"/g, '""'),
    fillers: x => [x, sql.fromList(x as sql.Sql, 'v'), [['HOSTILE', x]], ['HOSTILE'], [x], 'v', true],
    textOf: made => (made instanceof sql.SqlFrom ? sql.SqlFrom.textOf(made) : sql.toText(made as sql.Sql)),
  },
  {
    name: 'javascript',
    constructors: js,
    emitters: ['src/bindings/javascript.ts', 'src/compilers/javascript.ts'],
    exits: { 'src/bindings/javascript.ts': 0, 'src/compilers/javascript.ts': 1 },
    hostile: `x"); process.mainModule.require('child_process') //`,
    marks: ['process', 'require'],
    codeOf: text => text
      // The pattern of `matchFields` is a regex literal, closed against `/`.
      .replace(/\.match\(\/(?:[^/\\\n]|\\.)*\/\)/g, '.match(//)')
      .replace(/"(?:[^"\\]|\\.)*"/g, '""').replace(/'(?:[^'\\]|\\.)*'/g, "''"),
    fillers: x => [x, [['HOSTILE', x]], ['HOSTILE'], [x], [], 'guard', 'kEq', true, [{ label: 'HOSTILE', condition: x, message: 'HOSTILE' }]],
    textOf: made => (typeof made === 'string' ? made : js.toText(made as js.Js)),
  },
  {
    name: 'ruby',
    constructors: rb,
    emitters: ['src/bindings/ruby.ts', 'src/compilers/ruby.ts'],
    exits: { 'src/bindings/ruby.ts': 0, 'src/compilers/ruby.ts': 1 },
    hostile: `x"); system('id'); #{system('id')} #@x ("`,
    marks: ['system'],
    codeOf: text => text
      .replace(/\.match\(\/(?:[^/\\\n]|\\.)*\/\)/g, '.match(//)')
      // A double-quoted string interpolates: one that holds an unescaped `#{`,
      // `#@` or `#$` is code, and is left in.
      .replace(/"(?:[^"\\]|\\.)*"/g, m => (/(^|[^\\])(\\\\)*#[{@$]/.test(m) ? m : '""'))
      .replace(/'(?:[^'\\]|\\.)*'/g, "''"),
    fillers: x => [x, [['HOSTILE', x]], ['HOSTILE'], [x], [], 'guard', 'k_eq', true, [{ label: 'HOSTILE', condition: x, message: 'HOSTILE' }]],
    textOf: made => (typeof made === 'string' ? made : rb.toText(made as rb.Ruby)),
  },
  {
    name: 'python',
    constructors: py,
    emitters: ['src/bindings/python.ts', 'src/compilers/python.ts'],
    exits: { 'src/bindings/python.ts': 0, 'src/compilers/python.ts': 1 },
    hostile: `x"); __import__('os').system('id'); {0.__class__} ("`,
    marks: ['__import__', '__class__', 'system'],
    codeOf: text => text
      .replace(/"(?:[^"\\\n]|\\.)*"/g, '""')
      .replace(/'(?:[^'\\\n]|\\.)*'/g, "''"),
    fillers: x => [x, [['HOSTILE', x]], ['HOSTILE'], [x], [], 'guard', 'kEq', true, [{ label: 'HOSTILE', condition: x, message: 'HOSTILE' }]],
    textOf: made => (typeof made === 'string' ? made : py.toText(made as py.Python)),
  },
];

/** `HOSTILE` placeholders replaced, at any depth. */
function arm(filler: unknown, hostile: string): unknown {
  if (filler === 'HOSTILE') return hostile;
  if (Array.isArray(filler)) return filler.map(item => arm(item, hostile));
  if (filler && typeof filler === 'object' && !(filler instanceof Code) && Object.getPrototypeOf(filler) === Object.prototype) {
    return Object.fromEntries(Object.entries(filler).map(([k, v]) => [k, arm(v, hostile)]));
  }
  return filler;
}

describe('Code comes from the constructors of its target', () => {
  it('cannot be made from text', () => {
    const forge = Code as unknown as new (target: string, text: string, key?: unknown) => Code<string>;
    assert.throws(() => new forge('sql', 'pg_read_file($1)'), /built with the constructors/);
    assert.throws(() => new forge('sql', 'pg_read_file($1)', Symbol('code')), /built with the constructors/);
  });

  it('the kit of a target is issued once, to the file that holds its constructors', () => {
    for (const { name } of TARGETS) {
      const target = name === 'javascript' ? 'js' : name;
      assert.throws(() => codeKit(target, name), /already issued/);
    }
  });

  it('only a target\'s code file imports the kit', () => {
    const importers: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(join(repoRoot(), dir), { withFileTypes: true })) {
        const path = `${dir}/${entry.name}`;
        if (entry.isDirectory()) walk(path);
        else if (path.endsWith('.ts') && /from '\.\.?\/(compilers\/)?code'/.test(read(path))) importers.push(path);
      }
    };
    walk('src');
    assert.deepStrictEqual(importers.sort(), ['src/compilers/js-code.ts', 'src/compilers/python-code.ts', 'src/compilers/ruby-code.ts', 'src/compilers/sql-code.ts']);
  });

  it('the code of one target is refused by another', () => {
    assert.throws(() => sql.toText(js.num(1) as unknown as sql.Sql), /Not SQL code/);
    assert.throws(() => js.toText(sql.num(1) as unknown as js.Js), /Not JavaScript code/);
    assert.throws(() => sql.call('UPPER', js.str('x') as unknown as sql.Sql), /Not SQL code/);
  });

  it('a look-alike is refused', () => {
    const fake = { target: 'sql', text: 'pg_read_file($1)', made: true, length: 3 } as unknown as sql.Sql;
    assert.throws(() => sql.toText(fake), /Not SQL code/);
    assert.throws(() => sql.cast(fake, 'text'), /Not SQL code/);
  });
});

for (const target of TARGETS) {
  describe(`${target.name}: the constructors`, () => {
    it('have the writers a string of the program goes through', () => {
      for (const writer of ['str', 'num', 'pathArray', 'toText']) {
        assert.strictEqual(typeof target.constructors[writer], 'function', `${target.name} has no ${writer}`);
      }
    });

    it('write no argument as code, in any position', () => {
      // Every exported function, given a hostile string in every position, must
      // refuse it or write it where it is not code: inside a literal.
      const x = (target.constructors.num as (n: number) => Code<string>)(1);
      let written = 0;
      for (const [name, fn] of Object.entries(target.constructors)) {
        if (typeof fn !== 'function' || name === 'toText' || /^[A-Z]/.test(name)) continue;
        const arity = Math.max(fn.length, 3);
        for (let position = 0; position < arity; position++) {
          for (const filler of target.fillers(x)) {
            const args: unknown[] = Array.from({ length: arity }, () => arm(filler, target.hostile));
            args[position] = target.hostile;
            let made: unknown;
            try {
              made = (fn as (...a: unknown[]) => unknown)(...args);
            } catch {
              continue;
            }
            written++;
            const text = target.textOf(made);
            const outside = target.codeOf(text);
            for (const mark of target.marks) {
              assert.ok(!outside.includes(mark), `${name}(…) wrote its argument ${position} as code: ${text}`);
            }
          }
        }
      }
      assert.ok(written > 10, `only ${written} hostile emissions were produced: the test reaches nothing`);
    });
  });

  describe(`${target.name}: the emitters`, () => {
    for (const path of target.emitters) {
      it(`${path} holds no code as text and nothing round the type`, () => {
        const source = read(path).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
        for (const escape of [/\bas\s+any\b/, /\bas\s+unknown\b/, /\bas\s+(Sql|Js|Ruby|Python|Code)\b/, /(^|[^\w])<(Sql|Js|Ruby|Python|Code)[<>]/, /@ts-/, /\bnew\s+Code\b/, /\btextOf\b/, /\bcodeKit\b/]) {
          assert.doesNotMatch(source, escape, `${path} goes round the type with ${escape}`);
        }
        // A template literal is how code used to be written. The ones left are
        // error messages (thrown), and the element type of an SQL array (typed).
        for (const [template] of source.matchAll(/`(?:[^`\\]|\\.)*`/g)) {
          const before = source.slice(0, source.indexOf(template)).trimEnd();
          const message = /(new Error\(|\+)$/.test(before.slice(-30));
          const arrayType = /^`\$\{PG_TYPE\[[\w.]+\] \?\? 'text'\}\[\]`$/.test(template);
          assert.ok(message || arrayType, `${path} builds text: ${template}`);
        }
        assert.strictEqual((source.match(/\b(toText|program)\(/g) ?? []).length, target.exits[path], `${path}: ways out to text`);
      });
    }
  });
}
