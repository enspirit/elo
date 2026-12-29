import { describe, it } from 'node:test';
import assert from 'node:assert';
import * as js from '../../src/compilers/js-code';
import * as rb from '../../src/compilers/ruby-code';
import * as py from '../../src/compilers/python-code';
import { typecheckSnippets } from '../support/replay';

/**
 * The security reports on the JavaScript, Ruby and Python emissions, replayed
 * against compilers that build their code from constructors.
 * `sql-replay.unit.test.ts` does the same for SQL.
 *
 * Each case holds the emitter line as it was when it was vulnerable: taken
 * from the commit that fixed it where the history has it, and written from the
 * changelog's description otherwise. Two things are checked:
 *
 * 1. **As it was written, it no longer builds.** The line is type-checked
 *    inside an emitter of its target, and TypeScript must refuse it.
 * 2. **Rewritten with the constructors by someone who has not understood the
 *    danger**, it is either impossible to say (TypeScript refuses again, and a
 *    cast is refused when it runs) or it comes out harmless.
 *
 * What this strategy does NOT stop is listed per target, with what does, and
 * the counts are asserted so that neither list can be read as more than it is.
 */

interface Replay {
  /** What was reported, and in which release it was fixed. */
  bug: string;
  /** The vulnerable line, as it was. */
  was: string;
  /** The same intent, written with the constructors by a careless author. */
  rewritten: string;
  /** What TypeScript must say about `rewritten`, when it must refuse it. */
  refusedBecause?: RegExp;
  /** The same call with hostile operands, as text; or a call that must throw. */
  run: () => string;
  harmless: RegExp | 'throws';
}

interface Target {
  name: string;
  type: string;
  header: string[];
  /** A correct emitter, to show the snippets are type-checked for real. */
  correct: string;
  replays: Replay[];
  /** Reports the constructors do not stop: [report, what closes it]. */
  notThisStrategy: Array<[string, string]>;
}

const declarations = (type: string): string[] => [
  "import { IRExpr } from '../../src/ir';",
  "import { EmitContext } from '../../src/stdlib';",
  'declare const ir: { value: number; name: string; property: string }; declare const literal: { value: string };',
  'declare const p: { key: string }; declare const b: { name: string };',
  'declare const typeName: string; declare const guardType: string; declare const label: string; declare const message: string;',
  'declare const pattern: string; declare const segments: Array<string | number>; declare const parserMap: Record<string, string>;',
  `declare const value: ${type}; declare const object: ${type}; declare const body: ${type}; declare const condition: ${type};`,
  `declare const operand: ${type}; declare const subject: ${type}; declare const index: ${type};`,
  `declare const args: IRExpr[]; declare const ctx: EmitContext<${type}>;`,
  'void ctx; void args;',
];

const hostileJs = `x"); process.exit(1); ("`;
const hostileRuby = '#{exit} "; exit; "';
const hostilePython = `x"); __import__("os").system("id"); ("`;
const j1 = js.num(1);
const r1 = rb.num(1);
const p1 = py.num(1);
const J = js.toText;
const R = rb.toText;
const P = py.toText;

const JAVASCRIPT: Target = {
  name: 'JavaScript',
  type: 'Js',
  header: ["import * as js from '../../src/compilers/js-code';", "import { Js } from '../../src/compilers/js-code';", ...declarations('Js')],
  correct: "return js.method(ctx.emit(args[0]), 'toUpperCase');",
  replays: [
    {
      bug: 'AST-API injection through a numeric literal (1.0.1)',
      was: 'return ir.value.toString();',
      rewritten: 'return js.num(ir.value);',
      run: () => J(js.num(`1; ${hostileJs}`)),
      harmless: 'throws',
    },
    {
      bug: 'AST-API injection through an object key (1.0.1)',
      was: 'return `{${p.key}: ${value}}`;',
      rewritten: "return js.object([[p.key, value]], 'key');",
      run: () => J(js.object([[hostileJs, j1]], 'key')),
      harmless: 'throws',
    },
    {
      bug: 'Sandbox escape: `{__proto__: v}` set the prototype instead of a key (1.2.0)',
      was: 'return `{${p.key}: ${value}}`;',
      rewritten: "return js.object([[p.key, value]], 'key');",
      run: () => J(js.object([['__proto__', j1]], 'key')),
      harmless: /^\(\{\['__proto__'\]: 1\}\)$/,
    },
    {
      bug: 'AST-API injection through a variable name (1.0.1)',
      was: 'return ir.name;',
      rewritten: "return js.name(ir.name, 'variable');",
      run: () => J(js.name(hostileJs, 'variable')),
      harmless: 'throws',
    },
    {
      bug: 'A binding named as a keyword: `const class = 1` (GHSA-pr53, 1.2.5)',
      was: 'return `(() => { const ${b.name} = ${value}; return ${body}; })()`;',
      rewritten: 'return js.letBlock([[b.name, value]], body);',
      run: () => J(js.letBlock([['class', j1]], j1)),
      harmless: /const v_class = 1;/,
    },
    {
      bug: 'AST-API injection through a lambda parameter (1.0.1)',
      was: 'return `(${b.name}) => ${body}`;',
      rewritten: "return js.arrow([b.name], body, 'parameter');",
      run: () => J(js.arrow([hostileJs], j1, 'parameter')),
      harmless: 'throws',
    },
    {
      bug: 'Sandbox escape through a member read: `x.constructor` (0.9.12, 1.0.1, 1.2.1)',
      was: 'return `${object}.${ir.property}`;',
      rewritten: 'return js.property(object, ir.property);',
      refusedBecause: /is not assignable to parameter of type/,
      run: () => J(js.property(j1, 'constructor' as never)),
      harmless: 'throws',
    },
    {
      bug: 'Sandbox escape through `at()`: a computed read `x[k]` (1.2.3, typed 1.2.4)',
      was: 'return `${object}[${index}] ?? null`;',
      rewritten: 'return js.element(object, index);',
      refusedBecause: /'Js' is not assignable to parameter of type 'number'/,
      run: () => J(js.element(j1, 'constructor' as never)),
      harmless: 'throws',
    },
    {
      bug: 'AST-API injection through a path segment (1.0.1)',
      was: "return `[${segments.map(s => (typeof s === 'string' ? JSON.stringify(s) : s.toString())).join(', ')}]`;",
      rewritten: 'return js.pathArray(segments);',
      run: () => J(js.pathArray([hostileJs])),
      harmless: 'throws',
    },
    {
      bug: 'Injection through a date, datetime or duration literal (0.9.7)',
      was: "return `DateTime.fromISO('${literal.value}')`;",
      rewritten: "return js.globalCall('DateTime.fromISO', js.str(literal.value));",
      run: () => J(js.globalCall('DateTime.fromISO', js.str(`2020'); process.exit(1); ('`))),
      harmless: /^DateTime\.fromISO\("2020'\); process\.exit\(1\); \('"\)$/,
    },
    {
      bug: 'A constraint label ending in a backslash left its string (1.0.1)',
      was: "return `pRaise('guard', '${label}', '${message}')`;",
      rewritten: "return js.guardBlock('guard', [{ label, condition, message }], body);",
      run: () => J(js.guardBlock('guard', [{ label: `x\\'); process.exit(1); ('`, condition: j1, message: 'm' }], j1)),
      harmless: /pRaise\("guard", "x\\\\'\); process\.exit\(1\); \('", "m"\)/,
    },
    {
      bug: 'An extract template closed its regex literal with U+2028 (1.2.4)',
      was: 'return `${subject}.match(/${pattern}/)`;',
      rewritten: "return js.matchFields([pattern, ''], ['f'], subject);",
      run: () => J(js.matchFields(['a\u2028/; process.exit(1); /', ''], ['f'], j1)),
      harmless: /kExtract\(s, \["a\\u2028\/; process\.exit\(1\); \/", ""\]\)/,
    },
    {
      bug: 'A sign in front of a sign: `--1` is a decrement (1.3.0)',
      was: 'return `-${operand}`;',
      rewritten: "return js.sign('-', operand, false);",
      run: () => J(js.sign('-', js.sign('-', j1, false), false)),
      harmless: /^-\(-1\)$/,
    },
    {
      bug: 'A type named `constructor` found an inherited name in the table of parsers (1.3.0)',
      was: 'return parserMap[typeName];',
      rewritten: 'return js.helper(typeName);',
      run: () => J(js.helper('constructor')),
      harmless: 'throws',
    },
  ],
  notThisStrategy: [
    ['The denylist of kFetch compared a key before it was coerced (1.2.0)', 'the kernel of helper-region.unit.test.ts: kMember, pSet and kAt are the only keyed accesses of the prelude'],
    ['A read through the prototype chain inside fetch and patch (1.1.0, 1.2.1)', 'the kernel of helper-region.unit.test.ts: kMember, pSet and kAt are the only keyed accesses of the prelude'],
    ['`__proto__` was not a data key in deepMerge and in pSchema (1.2.4)', 'the kernel of helper-region.unit.test.ts: kMember, pSet and kAt are the only keyed accesses of the prelude'],
    ['Record equality found inherited key names (1.3.0)', 'the prelude helper kEq; acceptance fixture security/proto-key'],
    ['Ordering a missing field counted it as 0 (1.3.0)', 'since task 0266 the constructor itself: a native operation on an operand of unknown kind is refused (unknown-kind.unit.test.ts)'],
    ['`length` of a library object returned a method (1.3.0)', 'since task 0266 the constructor itself: a native operation on an operand of unknown kind is refused (unknown-kind.unit.test.ts)'],
    ['Applying a value that is not a function raised a host error (1.3.0)', 'the prelude helper kApply, checked by the failure harness'],
    ['Unbounded string repetition and padding (1.1.0, 1.2.3)', 'bounded-primitives.unit.test.ts: every path names the bounded helper'],
  ],
};

const RUBY: Target = {
  name: 'Ruby',
  type: 'Ruby',
  header: ["import * as rb from '../../src/compilers/ruby-code';", "import { Ruby } from '../../src/compilers/ruby-code';", ...declarations('Ruby')],
  correct: "return rb.method(ctx.emit(args[0]), 'upcase');",
  replays: [
    {
      bug: 'AST-API injection through a numeric literal (1.0.1)',
      was: 'return ir.value.toString();',
      rewritten: 'return rb.num(ir.value);',
      run: () => R(rb.num('1; exit')),
      harmless: 'throws',
    },
    {
      bug: 'AST-API injection through an object key (1.0.1)',
      was: 'return `{${p.key}: ${value}}`;',
      rewritten: "return rb.hash([[p.key, value]], 'key');",
      run: () => R(rb.hash([['a: 1}; exit; {b', r1]], 'key')),
      harmless: 'throws',
    },
    {
      bug: 'AST-API injection through a variable name (1.0.1)',
      was: 'return ir.name;',
      rewritten: "return rb.name(ir.name, 'variable');",
      run: () => R(rb.name('exit; x', 'variable')),
      harmless: 'throws',
    },
    {
      bug: 'AST-API injection through a member name (1.0.1)',
      was: 'return `${object}[:${ir.property}]`;',
      rewritten: "return rb.memberRead(object, ir.property, 'member');",
      run: () => R(rb.memberRead(r1, 'x]; exit; [:y', 'member')),
      harmless: 'throws',
    },
    {
      bug: 'AST-API injection through a let binding name (1.0.1)',
      was: 'return `(${b.name} = ${value}; ${body})`;',
      rewritten: 'return rb.letBlock([[b.name, value]], body);',
      run: () => R(rb.letBlock([['x = exit; y', r1]], r1)),
      harmless: 'throws',
    },
    {
      bug: 'AST-API injection through a path segment (1.0.1)',
      was: "return `[${segments.map(s => (typeof s === 'string' ? `:${s}` : s.toString())).join(', ')}]`;",
      rewritten: 'return rb.pathArray(segments);',
      run: () => R(rb.pathArray(['x, exit, :y'])),
      harmless: 'throws',
    },
    {
      bug: 'Code execution through `#{…}` in a string literal (1.0.1)',
      was: 'return JSON.stringify(literal.value);',
      rewritten: 'return rb.str(literal.value);',
      run: () => R(rb.str(hostileRuby)),
      harmless: /^"\\#\{exit\} \\"; exit; \\""$/,
    },
    {
      bug: 'Code execution through `#{…}` in a date, datetime or duration literal (0.9.7, 1.2.4)',
      was: 'return `Date.parse(${JSON.stringify(literal.value)})`;',
      rewritten: "return rb.globalCall('Date.parse', rb.str(literal.value));",
      run: () => R(rb.globalCall('Date.parse', rb.str('2024-01-01#{`id`}'))),
      harmless: /^Date\.parse\("2024-01-01\\#\{`id`\}"\)$/,
    },
    {
      bug: 'Code execution through `#{…}` in an extract template (1.2.4)',
      was: 'return `${subject}.match(/${pattern}/)`;',
      rewritten: "return rb.matchFields([pattern, ''], ['f'], subject);",
      run: () => R(rb.matchFields(['#{exit} / ; exit; /', ''], ['f'], r1)),
      harmless: /k_extract\(s, \["\\#\{exit\} \/ ; exit; \/", ""\]\)/,
    },
    {
      bug: 'Code execution through `#{…}` in a constraint label (1.0.1)',
      was: 'return `p_raise(\'guard\', "${label}", "${message}") unless ${condition}`;',
      rewritten: "return rb.guardBlock('guard', [{ label, condition, message }], body);",
      run: () => R(rb.guardBlock('guard', [{ label: hostileRuby, condition: r1, message: 'm' }], r1)),
      harmless: /p_raise\('guard', "\\#\{exit\} \\"; exit; \\"", "m"\) unless 1/,
    },
    {
      bug: 'Injection through the kind of a guard, by the AST API (1.2.3)',
      was: "return `(p_raise('${guardType}', nil, \"failed\") unless ${condition}; ${body})`;",
      rewritten: 'return rb.guardBlock(guardType, [], body);',
      refusedBecause: /'string' is not assignable to parameter of type '"guard" \| "check"'/,
      run: () => R(rb.guardBlock(`x'); exit; ('` as never, [], r1)),
      harmless: 'throws',
    },
    {
      bug: 'A type name overwrote a Ruby constant, process-wide (1.2.4)',
      was: 'return `(${typeName} = ${value}; ${body})`;',
      rewritten: 'return rb.typedefBlock([[typeName, value]], body);',
      run: () => R(rb.typedefBlock([['String', r1]], r1)),
      harmless: /^\(_p_v_String = 1; v_String = ->/,
    },
    {
      bug: 'Code execution through a data path passed as a function: `&:sym` (1.3.0)',
      was: 'return `${object}.map(&${value})`;',
      rewritten: "return rb.methodWithBlock(object, 'map', value);",
      run: () => R(rb.methodWithBlock(r1, 'map', rb.pathArray(['instance_eval']))),
      harmless: /^1\.map\(&k_proc\(\[:instance_eval\]\)\)$/,
    },
    {
      bug: 'An exact bignum power on operands of unknown type: `**` (1.2.4)',
      was: 'return `${object} ** ${value}`;',
      rewritten: "return rb.op(object, '**', value);",
      refusedBecause: /'"\*\*"' is not assignable to parameter of type/,
      run: () => R(rb.op(r1, '**' as never, r1)),
      harmless: 'throws',
    },
    {
      bug: 'A type named `constructor` found an inherited name in the table of parsers (1.3.0)',
      was: 'return parserMap[typeName];',
      rewritten: 'return rb.helper(typeName);',
      run: () => R(rb.helper('constructor')),
      harmless: 'throws',
    },
  ],
  notThisStrategy: [
    ['`*` repeated a string or a list on operands of unknown type (1.1.0, 1.2.4, 1.3.0)', 'since task 0266 the constructor itself: a native operation on an operand of unknown kind is refused (unknown-kind.unit.test.ts)'],
    ['`concat` changed the string of the caller (1.3.0)', 'acceptance fixture security/concat-no-mutation: a listed method with the wrong meaning'],
    ['`String` of a list wrote a quote wrong (1.3.0)', 'the prelude helper; acceptance fixture security/string-of-quotes'],
    ['The exponent of `round` had no bound (GHSA-65cf, 1.2.5)', 'the prelude helper, checked by bounded-primitives.unit.test.ts'],
    ['Applying a value that is not a function raised NoMethodError (1.3.0)', 'the prelude helper k_apply, checked by the failure harness'],
    ['An operand lost its parentheses: `7 % (2 * 3)` was written `7 % 2 * 3` (attack round on 1.3.0)', 'the level each constructor gives its result and asks of its operands, enumerated by test-grouping.sh'],
    ['A key written twice was typed from its first value and held its last, so a bare operator ran on a string (attack round on 1.3.0)', 'objectOf, which refuses a name twice in an object or a type: transform.unit.test.ts'],
  ],
};

const PYTHON: Target = {
  name: 'Python',
  type: 'Python',
  header: ["import * as py from '../../src/compilers/python-code';", "import { Python } from '../../src/compilers/python-code';", ...declarations('Python')],
  correct: "return py.method(ctx.emit(args[0]), 'upper');",
  replays: [
    {
      bug: 'AST-API injection through a numeric literal (1.0.1)',
      was: 'return ir.value.toString();',
      rewritten: 'return py.num(ir.value);',
      run: () => P(py.num('1, exit()')),
      harmless: 'throws',
    },
    {
      bug: 'AST-API injection through a variable name (1.0.1)',
      was: 'return ir.name;',
      rewritten: "return py.name(ir.name, 'variable');",
      run: () => P(py.name('exit()', 'variable')),
      harmless: 'throws',
    },
    {
      bug: 'AST-API injection through a member name (1.0.1)',
      was: 'return `${object}.get(${JSON.stringify(ir.property)})`;',
      rewritten: "return py.helperCall('kMember', object, py.identifierString(ir.property, 'member'));",
      run: () => P(py.identifierString(hostilePython, 'member')),
      harmless: 'throws',
    },
    {
      bug: 'AST-API injection through a let binding name (1.0.1)',
      was: 'return `(${b.name} := ${value}, ${body})[-1]`;',
      rewritten: 'return py.letBlock([[b.name, value]], body);',
      run: () => P(py.letBlock([['x := exit(), y', p1]], p1)),
      harmless: 'throws',
    },
    {
      bug: 'AST-API injection through a lambda parameter (1.0.1)',
      was: 'return `lambda ${b.name}: ${body}`;',
      rewritten: "return py.lambda([b.name], body, 'parameter');",
      run: () => P(py.lambda(['x=exit()'], p1, 'parameter')),
      harmless: 'throws',
    },
    {
      bug: 'AST-API injection through a path segment (1.0.1)',
      was: "return `[${segments.map(s => (typeof s === 'string' ? JSON.stringify(s) : s.toString())).join(', ')}]`;",
      rewritten: 'return py.pathArray(segments);',
      run: () => P(py.pathArray([hostilePython])),
      harmless: 'throws',
    },
    {
      bug: 'Injection through a date, datetime or duration literal (0.9.7)',
      was: "return `EloDuration.from_iso('${literal.value}')`;",
      rewritten: "return py.call('EloDuration.from_iso', py.str(literal.value));",
      run: () => P(py.call('EloDuration.from_iso', py.str(`P1D'); exit(); ('`))),
      harmless: /^EloDuration\.from_iso\("P1D'\); exit\(\); \('"\)$/,
    },
    {
      bug: 'A type named `constructor` wrote JavaScript into the Python output (1.3.0)',
      was: 'return parserMap[typeName];',
      rewritten: 'return py.helper(typeName);',
      run: () => P(py.helper('constructor')),
      harmless: 'throws',
    },
    {
      bug: 'An exact bignum power on operands of unknown type: `**` (1.2.4)',
      was: 'return `${object} ** ${value}`;',
      rewritten: "return py.op(object, '**', value);",
      refusedBecause: /'"\*\*"' is not assignable to parameter of type/,
      run: () => P(py.op(p1, '**' as never, p1)),
      harmless: 'throws',
    },
    {
      bug: 'A read of an attribute by a name of the program: a dunder (the data contract of 1.1.0)',
      was: 'return `${object}.${ir.property}`;',
      rewritten: 'return py.property(object, ir.property);',
      refusedBecause: /is not assignable to parameter of type/,
      run: () => P(py.property(p1, '__class__' as never)),
      harmless: 'throws',
    },
  ],
  notThisStrategy: [
    ['`*` repeated a string on operands of unknown type, `%` was a format (1.1.0, 1.2.4)', 'since task 0266 the constructor itself: a native operation on an operand of unknown kind is refused (unknown-kind.unit.test.ts)'],
    ['The exponent of `round` had no bound (GHSA-65cf, 1.2.5)', 'the prelude helper, checked by bounded-primitives.unit.test.ts'],
    ['Applying a value that is not a function raised TypeError (1.3.0)', 'the prelude helper kApply, checked by the failure harness'],
    ['An operand lost its parentheses: `isNull(a || b)` was written `a or b is None`, and `7 % (2 * 3)` as `7 % 2 * 3` (attack round on 1.3.0)', 'the level each constructor gives its result and asks of its operands, enumerated by test-grouping.sh'],
    ['A key written twice was typed from its first value and held its last, so a bare operator ran on a string (attack round on 1.3.0)', 'objectOf, which refuses a name twice in an object or a type: transform.unit.test.ts'],
  ],
};

/**
 * Reports on the compiler itself, which no way of writing the output touches.
 */
const COMPILER_ITSELF: Array<[string, string]> = [
  ['Parser and checker stack overflows (1.1.0, 1.2.4, GHSA-76c4)', 'the depth guard, and iterative walks'],
  ['Exponential or quadratic compile time (1.1.1, GHSA-g6vp, five reports of 1.3.0)', 'compile-cost.unit.test.ts'],
  ['Callable labels and templates ran inside the compiler (GHSA-3j7r)', 'the validator of the AST API'],
  ['A Y combinator did not terminate (1.1.0)', 'the checker refuses to apply a value not known to be a function'],
];

for (const target of [JAVASCRIPT, RUBY, PYTHON]) {
  describe(`Every past ${target.name} emission bug, replayed against constructors`, () => {
    const refusesText = new RegExp(`is not assignable to type '${target.type}'`);
    const was = typecheckSnippets(target.type, target.header, target.replays.map(r => r.was));
    const rewritten = typecheckSnippets(target.type, target.header, target.replays.map(r => r.rewritten));

    it('the snippets are type-checked for real: a correct emitter builds', () => {
      assert.deepStrictEqual(typecheckSnippets(target.type, target.header, [target.correct]), [[]]);
    });

    target.replays.forEach((replay, i) => {
      describe(replay.bug, () => {
        it('as it was written, it does not build', () => {
          assert.ok(was[i].some(m => refusesText.test(m)), `expected TypeScript to refuse text as code, got: ${was[i].join(' | ') || 'no error'}`);
        });

        if (replay.refusedBecause) {
          it('rewritten with the constructors, it still does not build', () => {
            assert.ok(
              rewritten[i].some(m => replay.refusedBecause!.test(m)),
              `expected ${replay.refusedBecause}, got: ${rewritten[i].join(' | ') || 'no error'}`
            );
          });
        } else {
          it('rewritten with the constructors, it builds', () => {
            assert.deepStrictEqual(rewritten[i], []);
          });
        }

        if (replay.harmless === 'throws') {
          it('and with hostile operands, or forced past the type, it is refused when it runs', () => {
            assert.throws(replay.run);
          });
        } else {
          it('and with hostile operands it comes out harmless', () => {
            assert.match(replay.run(), replay.harmless as RegExp);
          });
        }
      });
    });
  });
}

describe('What the replays add up to', () => {
  it('the counts, so that the list is not read as more than it is', () => {
    const count = (t: Target) => [t.replays.length, t.notThisStrategy.length];
    assert.deepStrictEqual(
      { javascript: count(JAVASCRIPT), ruby: count(RUBY), python: count(PYTHON), compiler: COMPILER_ITSELF.length },
      { javascript: [14, 8], ruby: [15, 7], python: [10, 5], compiler: 4 }
    );
  });

  it('every report the constructors do not stop names what does', () => {
    for (const [bug, closedBy] of [...JAVASCRIPT.notThisStrategy, ...RUBY.notThisStrategy, ...PYTHON.notThisStrategy, ...COMPILER_ITSELF]) {
      assert.ok(bug.length > 20 && closedBy.length > 20);
    }
  });
});
