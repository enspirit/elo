import { describe, it } from 'node:test';
import assert from 'node:assert';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import ts from 'typescript';
import * as sql from '../../src/compilers/sql-code';
import { Sql, toText } from '../../src/compilers/sql-code';

/**
 * Every SQL security bug in this repository's history, replayed against a
 * compiler that builds SQL from constructors.
 *
 * Each case holds the emitter line as it was when it was vulnerable, taken
 * from the commit that fixed it (a node is named `literal` where two kinds of
 * node were both `ir`). Two things are checked:
 *
 * 1. **As it was written, it no longer builds.** The line is type-checked
 *    inside an SQL emitter, and TypeScript must refuse it. This is what
 *    "by construction" means: the bug is a compile error in Elo's own source.
 * 2. **Rewritten with the constructors by someone who has not understood the
 *    danger**, it is either impossible to say (TypeScript refuses again, and a
 *    cast is refused when it runs) or it comes out harmless.
 *
 * A case that this strategy does NOT stop is listed at the end, so that the
 * list is not read as more than it is.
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

interface Replay {
  /** What was reported, and where it was fixed. */
  bug: string;
  /** The vulnerable line, as it was. */
  was: string;
  /** The same intent, written with the constructors by a careless author. */
  rewritten: string;
  /** What TypeScript must say about `rewritten`, when it must refuse it. */
  refusedBecause?: RegExp;
  /**
   * When `rewritten` builds: the same call with hostile operands, and what the
   * text must look like — or that it must throw.
   */
  run?: () => Sql;
  harmless?: RegExp | 'throws';
}

const hostile = `x'); SELECT pg_read_file('/etc/passwd') --`;
const one = sql.num(1);

const REPLAYS: Replay[] = [
  {
    bug: 'AST-API injection through a numeric literal (fb57dd3)',
    was: 'return ir.value.toString();',
    rewritten: 'return sql.num(ir.value);',
    run: () => sql.num(`1; ${hostile}`),
    harmless: 'throws',
  },
  {
    bug: 'AST-API injection through an object key (fb57dd3)',
    was: "return `jsonb_build_object('${p.key}', ${value})`;",
    rewritten: "return sql.jsonObject([[p.key, value]], 'key');",
    run: () => sql.jsonObject([[hostile, one]], 'key'),
    harmless: 'throws',
  },
  {
    bug: 'AST-API injection through a variable name (fb57dd3)',
    was: "return ir.name === '_' ? '$1' : ir.name;",
    rewritten: "return ir.name === '_' ? sql.parameter() : sql.column(ir.name, 'variable');",
    run: () => sql.column(hostile, 'variable'),
    harmless: 'throws',
  },
  {
    bug: 'AST-API injection through a json key (fb57dd3)',
    was: "return `${object}->>'${ir.property}'`;",
    rewritten: 'return sql.jsonText(object, sql.str(ir.property));',
    run: () => sql.jsonText(one, sql.str(hostile)),
    harmless: /^1->>'x''\); SELECT pg_read_file\(''\/etc\/passwd''\) --'$/,
  },
  {
    bug: 'AST-API injection through a let binding name (fb57dd3)',
    was: 'return `(SELECT ${body} FROM (SELECT ${value} AS ${b.name}) AS _let)`;',
    rewritten: 'return sql.letChain([[b.name, value]], body);',
    run: () => sql.letChain([[hostile, one]], one),
    harmless: 'throws',
  },
  {
    bug: 'AST-API injection through a path segment (fb57dd3)',
    was: "return `ARRAY[${segments.map(s => typeof s === 'string' ? `'${s}'` : s.toString()).join(', ')}]`;",
    rewritten: 'return sql.pathArray(segments);',
    run: () => sql.pathArray([hostile]),
    harmless: 'throws',
  },
  {
    bug: 'Injection through a date literal, by a quote (79a0b89) then by a backslash (squ11z1)',
    was: "return `DATE '${literal.value}'`;",
    rewritten: "return sql.typedConstant('DATE', literal.value);",
    run: () => sql.typedConstant('DATE', `2020-01-01\\' + pg_sleep(9) --`),
    harmless: /^DATE E'2020-01-01\\\\'' \+ pg_sleep\(9\) --'$/,
  },
  {
    bug: 'Injection through the key of the fetch object form (squ11z1)',
    was: "return `jsonb_build_object('${key}', (${data})::jsonb #> (${path})::text[])`;",
    rewritten: "return sql.jsonObject([[key, sql.op(sql.cast(sql.paren(data), 'jsonb'), '#>', path)]], 'fetch key');",
    run: () => sql.jsonObject([[`k', (SELECT usename FROM pg_user LIMIT 1), 'x`, one]], 'fetch key'),
    harmless: 'throws',
  },
  {
    bug: 'Unbounded REPEAT, LPAD and RPAD (squ11z1 audit, c51f10e)',
    was: 'return `REPEAT(${ctx.emit(args[0])}, ${ctx.emit(args[1])})`;',
    rewritten: "return sql.call('REPEAT', ctx.emit(args[0]), ctx.emit(args[1]));",
    refusedBecause: /'"REPEAT"' is not assignable to parameter of type/,
    run: () => sql.call('REPEAT' as never, one, one),
    harmless: 'throws',
  },
  {
    bug: 'Data used as a regular expression in replace (49c0a2b)',
    was: 'return `REGEXP_REPLACE(${ctx.emit(args[0])}, ${ctx.emit(args[1])}, ${ctx.emit(args[2])})`;',
    rewritten: "return sql.call('REGEXP_REPLACE', ctx.emit(args[0]), ctx.emit(args[1]), ctx.emit(args[2]));",
    refusedBecause: /'"REGEXP_REPLACE"' is not assignable to parameter of type/,
    run: () => sql.call('REGEXP_REPLACE' as never, one, one, one),
    harmless: 'throws',
  },
  {
    bug: 'A sign in front of a sign is a comment: `--1` (nonbangkok, 89940fa)',
    was: 'return `-${operand}`;',
    rewritten: "return sql.sign('-', operand, false);",
    run: () => sql.sign('-', sql.sign('-', one, false), false),
    harmless: /^-\(-1\)$/,
  },
  {
    bug: 'A free name that PostgreSQL reads as a keyword: current_user (task 0258)',
    was: "return bound ? bindingName(name, 'variable name') : assertSafeIdentifier(name, 'variable name');",
    rewritten: "return bound ? sql.binding(name, 'variable name') : sql.column(name, 'variable name');",
    run: () => sql.column('current_user', 'variable name'),
    harmless: /^"current_user"$/,
  },
  {
    bug: 'The same, by someone who wants the keyword',
    was: "return 'current_user';",
    rewritten: "return sql.keyword('current_user');",
    refusedBecause: /'"current_user"' is not assignable to parameter of type/,
    run: () => sql.keyword('current_user' as never),
    harmless: 'throws',
  },
  {
    bug: 'A field of a value that is not a row is a function call: x.name (Sorey Evm) and $1.ts_stat (0xYoung, task 0259)',
    was: 'return `${object}.${prop}`;',
    rewritten: 'return sql.field(object, prop);',
    refusedBecause: /Property 'field' does not exist/,
  },
  {
    bug: 'The same, through the dotted name the compiler does write: _r.s',
    was: 'return `${object}.${prop}`;',
    rewritten: 'return sql.rowColumn(prop);',
    refusedBecause: /'string' is not assignable to parameter of type/,
    run: () => sql.rowColumn('ts_stat' as never),
    harmless: 'throws',
  },
  {
    bug: 'The same, through an operator',
    was: 'return `${object}.${prop}`;',
    rewritten: "return sql.op(object, '.', sql.str(prop));",
    refusedBecause: /'"\."' is not assignable to parameter of type/,
    run: () => sql.op(one, '.' as never, one),
    harmless: 'throws',
  },
  {
    bug: 'endsWith written with LIKE, so that data was a pattern (task 0258)',
    was: "return `(${ctx.emit(args[0])} LIKE '%' || ${ctx.emit(args[1])})`;",
    rewritten: 'return sql.like(ctx.emit(args[0]), ctx.emit(args[1]));',
    refusedBecause: /'Sql' is not assignable to parameter of type '"%\[\]"'/,
    run: () => sql.like(one, sql.str('%') as never),
    harmless: 'throws',
  },
  {
    bug: 'The same, through an operator',
    was: "return `(${ctx.emit(args[0])} LIKE '%' || ${ctx.emit(args[1])})`;",
    rewritten: "return sql.op(ctx.emit(args[0]), 'LIKE', ctx.emit(args[1]));",
    refusedBecause: /'"LIKE"' is not assignable to parameter of type/,
    run: () => sql.op(one, 'LIKE' as never, one),
    harmless: 'throws',
  },
  {
    bug: 'The pattern of extract quoted by hand, its backslashes raw (found by task 0261 itself)',
    was: "return `regexp_match(${ctx.emit(args[0])}, '${pattern.replace(/'/g, \"''\")}')`;",
    rewritten: "return sql.call('regexp_match', ctx.emit(args[0]), sql.str(pattern));",
    run: () => sql.call('regexp_match', one, sql.str(`a\\`)),
    harmless: /^regexp_match\(1, E'a\\\\'\)$/,
  },
  {
    bug: 'What no report has tried yet: reading a server file',
    was: 'return `pg_read_file(${ctx.emit(args[0])})`;',
    rewritten: "return sql.call('pg_read_file', ctx.emit(args[0]));",
    refusedBecause: /'"pg_read_file"' is not assignable to parameter of type/,
    run: () => sql.call('pg_read_file' as never, one),
    harmless: 'throws',
  },
  {
    bug: 'What no report has tried yet: a table',
    was: 'return `(SELECT usename FROM pg_user LIMIT 1)`;',
    rewritten: "return sql.subquery(sql.listName('usename'), sql.fromTable('pg_user'));",
    refusedBecause: /'"usename"' is not assignable|Property 'fromTable' does not exist/,
  },
];

/**
 * What building SQL from constructors does not stop. These were real reports,
 * and each is closed by something else, named here.
 */
const NOT_THIS_STRATEGY: Array<[string, string]> = [
  ['A nested patch() made the compiler hang (0xYoung)', 'compile-cost.unit.test.ts: the work is memoised, and every function is nested in each operand'],
  ['Selectors read more than Elo\'s grammar: Int(\' 12 \'), Datetime with an offset', 'the prelude, checked by selector-grammar.elo and sql-refusals.elo'],
  ['A patch at a huge index allocated without bound', 'the prelude helper elo_patch, checked by bounded-primitives.unit.test.ts'],
  ['A json field read compared as text: \'10\' < \'9\'', 'acceptance fixtures: a wrong answer inside the grammar is still a wrong answer'],
];

/** Type-check each snippet as the body of an SQL emitter, and collect what TypeScript says. */
function typecheck(snippets: string[]): string[][] {
  const root = repoRoot();
  const virtual = join(root, 'test/unit/__sql_replay_snippets__.ts');
  const header = [
    "import * as sql from '../../src/compilers/sql-code';",
    "import { Sql } from '../../src/compilers/sql-code';",
    "import { IRExpr } from '../../src/ir';",
    "import { EmitContext } from '../../src/stdlib';",
    "import { assertSafeIdentifier, bindingName } from '../../src/compilers/_validate';",
    'declare const ir: { value: number; name: string; property: string }; declare const literal: { value: string };',
    'declare const p: { key: string }; declare const b: { name: string };',
    'declare const key: string; declare const prop: string; declare const name: string; declare const pattern: string;',
    'declare const bound: boolean; declare const segments: Array<string | number>;',
    'declare const value: Sql; declare const object: Sql; declare const body: Sql; declare const data: Sql;',
    'declare const path: Sql; declare const operand: Sql;',
    'declare const args: IRExpr[]; declare const ctx: EmitContext<Sql>;',
    'void assertSafeIdentifier; void bindingName;',
  ];
  const lines = [...header, ...snippets.map((snippet, i) => `export function snippet${i}(): Sql { ${snippet} }`)];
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

describe('Every past SQL security bug, replayed against constructors', () => {
  const was = typecheck(REPLAYS.map(r => r.was));
  const rewritten = typecheck(REPLAYS.map(r => r.rewritten));

  it('the snippets are type-checked for real: a correct emitter builds', () => {
    const [ok] = typecheck(["return sql.call('UPPER', ctx.emit(args[0]));"]);
    assert.deepStrictEqual(ok, []);
  });

  REPLAYS.forEach((replay, i) => {
    describe(replay.bug, () => {
      it('as it was written, it does not build', () => {
        assert.ok(
          was[i].some(message => /is not assignable to type 'Sql'/.test(message)),
          `expected TypeScript to refuse text as SQL, got: ${was[i].join(' | ') || 'no error'}`
        );
      });

      if (replay.refusedBecause) {
        it('rewritten with the constructors, it still does not build', () => {
          assert.ok(
            rewritten[i].some(message => replay.refusedBecause!.test(message)),
            `expected ${replay.refusedBecause}, got: ${rewritten[i].join(' | ') || 'no error'}`
          );
        });
      } else {
        it('rewritten with the constructors, it builds', () => {
          assert.deepStrictEqual(rewritten[i], []);
        });
      }

      if (replay.run) {
        const run = replay.run;
        if (replay.harmless === 'throws') {
          it('and with hostile operands, or forced past the type, it is refused when it runs', () => {
            assert.throws(run);
          });
        } else {
          it('and with hostile operands it comes out harmless', () => {
            assert.match(toText(run()), replay.harmless as RegExp);
          });
        }
      }
    });
  });

  it('says what this strategy does not stop, and what does', () => {
    for (const [bug, closedBy] of NOT_THIS_STRATEGY) {
      assert.ok(bug.length > 20 && closedBy.length > 20);
    }
  });
});
