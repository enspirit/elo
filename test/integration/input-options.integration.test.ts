import { describe, it } from 'node:test';
import assert from 'node:assert';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { DateTime, Duration, Interval } from 'luxon';
import { compile, dig } from '../../src/compile';
import { TypecheckError } from '../../src';
import { parse } from '../../src/parser';
import { compileToJavaScript } from '../../src/compilers/javascript';
import { compileToRuby } from '../../src/compilers/ruby';
import { compileToPython } from '../../src/compilers/python';
import { compileToSQL } from '../../src/compilers/sql';
import { getPrelude } from '../../src/preludes';

/**
 * The two options of a compile: `--input-type T`, which types the whole
 * program strictly and reads the input as `_ |> T` would before anything else,
 * and `--trust-input`, which leaves that reading out.
 */
const runtime = { DateTime, Duration, Interval };
const ORDER = '{ total: Float, day: Date, lines: [{ price: Float, qty: Int }], note :? String }';
const order = { total: '12.5', day: '2026-01-05', lines: [{ price: 2, qty: '3' }] };
const read = {
  total: 12.5, day: DateTime.fromISO('2026-01-05', { zone: 'utc' }), lines: [{ price: 2, qty: 3 }],
};
type Run = (input: unknown) => any;
const run = (source: string, input: unknown, options: object): any =>
  compile<Run>(source, { runtime, ...options } as any)(input);

const ROOT = join(__dirname, '../../..');
const bin = (name: string, ...args: string[]) =>
  spawnSync('node', [join(ROOT, 'bin', name), ...args], { encoding: 'utf-8' });

const TARGETS = { js: compileToJavaScript, ruby: compileToRuby, python: compileToPython } as const;
/** The expression of a compiled program, without the helpers in front of it. */
const body = (code: string) => {
  const js = code.lastIndexOf('} return ');
  const start = js >= 0 ? js : code.lastIndexOf(' end; ');
  return code.slice(Math.max(start, 0));
};

describe('--input-type - the input is read once, as `_ |> T` reads it', () => {
  it('converts what a schema converts', () => {
    assert.strictEqual(run('_.total * 2', order, { inputType: ORDER }), 25);
    assert.strictEqual(run('year(_.day)', order, { inputType: ORDER }), 2026);
    assert.strictEqual(run('reduce(_.lines, 0, fn(a, l ~> a + l.price * l.qty))', order, { inputType: ORDER }), 6);
  });

  it('refuses an input of another type, before the program reads any of it', () => {
    for (const source of ['_.total * 2', '1 + 1']) {
      assert.throws(() => run(source, { ...order, total: 'x' }, { inputType: ORDER }), (e: any) => {
        assert.strictEqual(e.kind, 'schema');
        assert.strictEqual(e.path, '.total');
        return true;
      });
    }
  });

  it('answers what the program answers when it reads its input itself', () => {
    const source = 'map(_.lines, fn(l ~> l.price * l.qty))';
    assert.deepStrictEqual(
      run(source, order, { inputType: ORDER }),
      run(`let O = ${ORDER}, o = _ |> O in map(o.lines, fn(l ~> l.price * l.qty))`, order, {})
    );
  });

  it('is what a module and a function of the program read too', () => {
    const loader = (id: string) => ({ id, source: '_.total' });
    assert.strictEqual(run("import './m' as t\nt", order, { inputType: ORDER, loader }), 12.5);
    assert.strictEqual(run('let f = fn(x ~> x + _.total) in f(1)', order, { inputType: ORDER }), 13.5);
  });

  it('takes a type with constraints, and holds the input to them', () => {
    const inputType = '{ n: Int(i | i > 0) }';
    assert.strictEqual(run('_.n + 1', { n: 1 }, { inputType }), 2);
    assert.throws(() => run('_.n + 1', { n: 0 }, { inputType }), (e: any) => e.kind === 'constraint');
  });

  it('is on the four compile functions, and refuses what is wrong under the type', () => {
    for (const compileTo of [...Object.values(TARGETS), compileToSQL] as Array<(e: any, o?: any) => string>) {
      assert.ok(compileTo(parse('_.total * 2'), { inputType: ORDER }).length > 0);
      assert.throws(() => compileTo(parse('upper(_.total)'), { inputType: ORDER }), /upper/);
      assert.throws(() => compileTo(parse('_.nope'), { inputType: ORDER }), /nope/);
      assert.throws(() => compileTo(parse('_'), { inputType: 'Nope' }), /Nope/);
    }
  });

  it('reads nothing on entry with Any, and still types the program strictly', () => {
    assert.throws(() => run('_.total * 2', order, { inputType: 'Any' }), /unknown/i);
    assert.strictEqual(run(`let O = ${ORDER}, o = _ |> O in o.total * 2`, order, { inputType: 'Any' }), 25);
  });

  it('gives its own names no meaning in the program', () => {
    assert.throws(() => run('_ |> Input', order, { inputType: ORDER }), /Input/);
    assert.strictEqual(run("let Input = Int in '3' |> Input", order, { inputType: ORDER }), 3);
  });

  it('nests no deeper than the program does', () => {
    let source = '_.total';
    for (let i = 0; i < 8; i++) source = `let x${i} = (${source}) + 1 in x${i}`;
    assert.strictEqual(run(source, order, { inputType: ORDER }), 20.5);
  });
});

describe('dig - the host reads its own objects', () => {
  class Item { get price() { return 12; } go() { return 1; } }
  const open = (value: any, name: string) => (typeof value[name] === 'function' ? null : value[name]);

  it('is an option of compile(), with the default one exported', () => {
    assert.strictEqual(run('_.price', new Item(), {}), null);
    assert.strictEqual(run('[_.price, _.go, _.nope]', new Item(), { dig: open }).join(), [12, null, null].join());
    assert.strictEqual(run('_.price', new Item(), { dig }), null);
    assert.strictEqual(run('_.a.b', { a: { b: 1 } }, { dig }), 1);
    assert.strictEqual(run('_.price + 1', new Item(), { dig: open, inputType: '{ price: Int }' }), 13);
    assert.throws(() => run('1', null, { dig: true }), /dig is 'default', 'attributes' or a function/);
  });

  it('the exported one reads an own property of a record, and nothing else', () => {
    assert.strictEqual(dig({ a: 1 }, 'a'), 1);
    for (const [value, name] of [[{ a: 1 }, 'toString'], [{ a: 1 }, '__proto__'], [[1], 'length'], ['a', 'length'], [null, 'a'], [undefined, 'a'], [new Item(), 'price'], [{ a: 1 }, 0], [DateTime.utc(), 'year']] as const) {
      assert.strictEqual(dig(value, name as string), null);
    }
  });

  it('is ready-made under attributes, on every target that has objects', () => {
    assert.strictEqual(run('[_.price, _.go, _.nope]', new Item(), { dig: 'attributes' }).join(), [12, null, null].join());
    assert.match(compileToJavaScript(parse('_.price'), { dig: 'attributes' }), /kMember\(_, "price", kAttributes\)/);
    assert.match(compileToRuby(parse('_.price'), { dig: 'attributes' }), /k_dig\(_, :price, method\(:k_attributes\)\)/);
    assert.match(compileToPython(parse('_.price'), { dig: 'attributes' }), /kMember\(_, "price", kAttributes\)/);
  });

  it('is taken from the context, the second operand of the program, under given', () => {
    assert.match(compileToJavaScript(parse('_.price'), { dig: 'given' }), /^\(function\(_, \$\) \{.*kMember\(_, "price", kGiven\(\$\)\)/);
    assert.match(compileToRuby(parse('_.price'), { dig: 'given' }), /^->\(_, _ctx = nil\) \{.*k_dig\(_, :price, k_given\(_ctx\)\)/);
    assert.match(compileToPython(parse('_.price'), { dig: 'given' }), /^\(lambda _, _ctx=None: .*kMember\(_, "price", kGiven\(_ctx\)\)/);
    assert.throws(() => run('1', null, { dig: 'given' }), /dig is 'default', 'attributes' or a function/);
  });

  it('is the default one when nothing is asked, and the program takes the input alone', () => {
    for (const options of [{}, { dig: 'default' as const }]) {
      assert.match(compileToJavaScript(parse('_.price'), options), /^\(function\(_\) \{.*kMember\(_, "price"\)/);
      assert.match(compileToRuby(parse('_.price'), options), /^->\(_\) \{.*o\.is_a\?\(Hash\) \? o\[:price\] : nil/);
      assert.match(compileToPython(parse('_.price'), options), /^\(lambda _: .*kMember\(_, "price"\)/);
    }
    assert.throws(() => compileToRuby(parse('_.price'), { dig: 'open' as never }), /Unknown dig: "open"/);
  });

  it('is --dig on eloc, which refuses it for sql', () => {
    assert.match(bin('eloc', '--dig', 'attributes', '-e', '_.price').stdout, /kAttributes\)/);
    assert.match(bin('eloc', '--dig', 'nope', '-e', '_.price').stderr, /Unknown dig/);
    assert.match(bin('eloc', '--dig', 'given', '-t', 'sql', '-e', '_.price').stderr, /not for sql/);
    assert.strictEqual(bin('eloc', '--dig', 'default', '-t', 'sql', '-e', '1').status, 0);
  });
});

describe('--trust-input - the input is of its type, and nothing reads it first', () => {
  const trusted = { inputType: ORDER, trustInput: true };

  it('answers the same on an input of that type', () => {
    for (const source of [
      '_.total * 2', 'year(_.day)', "(_.note | 'none')", 'map(_.lines, fn(l ~> l.price * l.qty))',
      'length(filter(_.lines, fn(l ~> l.qty > 1)))', 'sum(map(_.lines, fn(l ~> l.price)))',
    ]) {
      assert.deepStrictEqual(run(source, read, trusted), run(source, read, { inputType: ORDER }), source);
    }
  });

  it('needs the type of the input', () => {
    assert.throws(() => run('1', 1, { trustInput: true }), /trustInput.*inputType|input-type/);
    assert.throws(() => run('1', 1, { trustInput: true, inputType: 'Any' }), /Any/);
  });

  it('is what dropping the guards needs', () => {
    const ast = parse('guard _.total > 0 in _.total');
    for (const compileTo of Object.values(TARGETS) as Array<(e: any, o?: any) => string>) {
      assert.throws(() => compileTo(ast, { stripGuards: true }), /trustInput/);
      assert.throws(() => compileTo(ast, { stripGuards: true, inputType: ORDER }), /trustInput/);
      assert.doesNotMatch(compileTo(ast, { ...trusted, stripGuards: true }), /guard failed/);
    }
  });
});

describe('An operation on what the input is known to be is bare', () => {
  for (const [target, compileTo] of Object.entries(TARGETS) as Array<[string, (e: any, o?: any) => string]>) {
    for (const [name, options] of [
      ['checked', { inputType: ORDER }], ['trusted', { inputType: ORDER, trustInput: true }],
    ] as const) {
      const checks = (source: string) => (body(compileTo(parse(source), options)).match(/\bk_?arg\(/gi) ?? []).length;
      it(`${target}, ${name}: fields, elements, and names of them`, () => {
        for (const source of [
          '_.total * 2', 'let o = _ in o.total * o.total',
          'map(_.lines, fn(l ~> l.price * l.qty))', 'reduce(_.lines, 0.0, fn(a, l ~> l.price * l.qty))',
          'map(filter(_.lines, fn(l ~> l.qty > 1)), fn(l ~> l.price * 2))',
          'length(_.lines)',
        ]) assert.strictEqual(checks(source), 0, compileTo(parse(source), options));
      });
      it(`${target}, ${name}: not what only the checker says`, () => {
        // A parameter of a function that is called, and a field of what `fetch` answers.
        assert.strictEqual(checks('let f = fn(x ~> x * 2) in f(_.total)'), 1);
        assert.strictEqual(checks('first(_.lines | [{ price: 1.0, qty: 1 }]) == null'), 0);
      });
      it(`${target}, ${name}: a parameter is not the binding it hides`, () => {
        assert.strictEqual(checks('let x = _.total in let f = fn(x ~> x * 2) in f(1.0) + x * 2'), 1);
      });
    }
    it(`${target}: checked, the input is read by its type; trusted, it is not`, () => {
      const code = (options: object) => body(compileTo(parse('_.total * 2'), options));
      assert.match(code({ inputType: ORDER }), /p_?schema/i);
      assert.doesNotMatch(code({ inputType: ORDER, trustInput: true }), /p_?schema|p_?unwrap/i);
    });
    it(`${target}: without an input type nothing changed`, () => {
      const code = body(compileTo(parse('let T = { a: Int }, k = _ |> T in k.a * 2')));
      assert.match(code, /k_?arg\(/i);
    });
  }
});

describe('What a schema hands on is of the kind it names', () => {
  const HOST: Array<[string, string]> = [['ruby', 'ruby'], ['python', 'python3']];
  const HUGE = '9'.repeat(400);
  it('javascript', () => {
    assert.throws(() => run('_ * 2', HUGE, { inputType: 'Int' }), (e: any) => e.kind === 'schema');
  });
  for (const [target, host] of HOST) {
    it(target, () => {
      const code = TARGETS[target as 'ruby' | 'python'](parse('_ * 2'), { inputType: 'Int' } as any);
      const call = target === 'ruby'
        ? `begin; p((${code}).call(10 ** 400)); rescue => e; puts e.message; end`
        : `try:\n  print((${code})(10 ** 400))\nexcept Exception as e:\n  print(e)`;
      const { stdout, stderr } = spawnSync(host, ['-'], { input: `${getPrelude(target as any)}\n${call}\n`, encoding: 'utf-8' });
      assert.match(stdout, /a whole number is one a float holds/, stderr);
    });
  }
});

describe('eloc - two options, and no other mode', () => {
  it('prints the program compiled for its input', () => {
    const { status, stdout } = bin('eloc', '--input-type', '{ a: Int }', '-e', '_.a * 2');
    assert.strictEqual(status, 0);
    assert.match(stdout, /pSchema/);
    const bare = bin('eloc', '--input-type', '{ a: Int }', '--trust-input', '-e', '_.a * 2');
    assert.strictEqual(bare.status, 0);
    assert.doesNotMatch(bare.stdout, /pSchema/);
  });

  it('prints nothing for a program it refuses, and says every reason', () => {
    const { status, stdout, stderr } = bin('eloc', '--input-type', '{ a: Int }', '-e', 'upper(_.a) + _.b');
    assert.strictEqual(status, 1);
    assert.strictEqual(stdout, '');
    assert.match(stderr, /1:1: error: .*no-matching-signature/);
    assert.match(stderr, /unknown-field/);
  });

  it('refuses --trust-input and --strip-guards without what they stand on', () => {
    for (const args of [['--trust-input'], ['--strip-guards'], ['--strip-guards', '--input-type', 'Int']]) {
      const { status, stdout, stderr } = bin('eloc', ...args, '-e', '1');
      assert.strictEqual(status, 1, args.join(' '));
      assert.strictEqual(stdout, '');
      assert.match(stderr, /--input-type|--trust-input/);
    }
  });

  it('--typecheck is --input-type Any, and gives way to a type', () => {
    for (const program of ['1 + 1', 'upper(_)', 'if 1 then 2 else 3', 'let T = { a: Int }, k = _ |> T in k.a * 2']) {
      const [short, long] = [['--typecheck'], ['--input-type', 'Any']].map((args) => bin('eloc', ...args, '-e', program));
      assert.deepStrictEqual([short.status, short.stdout, short.stderr], [long.status, long.stdout, long.stderr], program);
    }
    const typed = bin('eloc', '--input-type', '{ a: Int }', '-e', '_.a * 2');
    assert.strictEqual(typed.status, 0);
    for (const args of [['--typecheck', '--input-type', '{ a: Int }'], ['--input-type', '{ a: Int }', '--typecheck']]) {
      assert.strictEqual(bin('eloc', ...args, '-e', '_.a * 2').stdout, typed.stdout);
    }
  });

  it('refuses the options that are gone, and any it does not know', () => {
    for (const option of ['--strict', '--optimize']) {
      const { status, stdout, stderr } = bin('eloc', option, '-e', '1');
      assert.strictEqual(status, 1, option);
      assert.strictEqual(stdout, '');
      assert.match(stderr, /--input-type/);
    }
    for (const name of ['eloc', 'elo']) {
      const { status, stderr } = bin(name, '--nope', '-e', '1');
      assert.strictEqual(status, 1, name);
      assert.match(stderr, /Unknown option: --nope/);
    }
  });

  it('gives the API every reason, with its position', () => {
    assert.throws(() => run('upper(_.a) + _.b', {}, { inputType: '{ a: Int }' }), (error: any) => {
      assert.ok(error instanceof TypecheckError);
      assert.deepStrictEqual(error.diagnostics.slice(0, 1).map((d) => [d.code, d.loc?.line, d.loc?.column]), [['no-matching-signature', 1, 1]]);
      return true;
    });
  });

  it('refuses them in the API as well', () => {
    for (const option of ['strict', 'typecheck', 'optimize']) {
      assert.throws(() => run('1', 1, { [option]: true }), /inputType/);
    }
  });
});
