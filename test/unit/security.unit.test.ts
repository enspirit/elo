import { LARGE } from '../support/large';
import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert';
import { unreadJavaScript, unreadRuby, unreadSQL } from '../support/unread';
import { compileToRuby, compileToJavaScript, compileToSQL, compileToPython, compile } from '../../src/index';
import { dateLiteral, dateTimeLiteral, durationLiteral, literal, typeDef, typeRef, typeSchema } from '../../src/ast';
import { parse, parseTypeExpr } from '../../src/parser';
import { typecheckWithAnnotations } from '../../src/typecheck';
import { transform } from '../../src/transform';
import { defaultFormats } from '../../src/formats';
import { sqlPrelude } from '../../src/preludes/sql';
import { MAX_STRING_LENGTH } from '../../src/runtime';
import { MAX_OUTPUT_LENGTH } from '../../src/compilers/_emit';
import { MAX_SIGNATURE_ARITY, typeGeneralizations } from '../../src/stdlib';
import { Types } from '../../src/types';
import { typeExprType } from '../../src/ir';
import { getFormat } from '../../src/formats';
import { createJavaScriptBinding } from '../../src/bindings/javascript';
import { DateTime, Duration, Interval } from 'luxon';

/**
 * Security: Ensure that values in date/datetime/duration literals are properly
 * escaped in emitted code. Without sanitization, a crafted value passed through
 * the programmatic AST API (e.g. dateLiteral(userInput)) could break out of
 * the generated string literal and inject arbitrary code in the target language.
 *
 * For example, a date value of: '+process.exit(1)+'
 * without escaping would produce:
 *   DateTime.fromISO(''+process.exit(1)+'')
 * which evaluates process.exit(1) as part of the return expression.
 *
 * The fix uses JSON.stringify (JS), escapeRubyDQ (Ruby) and single-quote
 * doubling (SQL) so the malicious payload stays inside the string boundary.
 * Ruby needs more than JSON.stringify: see the `#{}` interpolation suite below.
 */
describe('Security - Literal injection prevention', () => {

  // This payload injects code *within* the return expression via string
  // concatenation, so it executes when the function is called.
  // Without the fix, the emitter produces:
  //   DateTime.fromISO(''+process.exit(1)+'')
  // After the fix, JSON.stringify wraps the value in double quotes with
  // proper escaping, keeping everything inside a single string argument.
  const sqInjection = "'+process.exit(1)+'";

  // Same technique with double quotes
  const dqInjection = '"+process.exit(1)+"';

  describe('Exact output - single-quote injection', () => {
    it('date_literal for JavaScript', () => {
      assert.strictEqual(
        unreadJavaScript(dateLiteral(sqInjection)),
        `(function(_) { return DateTime.fromISO("'+process.exit(1)+'", { zone: "utc", outputCalendar: "gregory" }); })`
      );
    });

    it('datetime_literal for JavaScript', () => {
      assert.strictEqual(
        unreadJavaScript(dateTimeLiteral(sqInjection)),
        `(function(_) { return DateTime.fromISO("'+process.exit(1)+'", { zone: "utc", outputCalendar: "gregory" }); })`
      );
    });

    it('duration_literal for JavaScript', () => {
      assert.strictEqual(
        unreadJavaScript(durationLiteral(sqInjection)),
        `(function(_) { return Duration.fromISO("'+process.exit(1)+'"); })`
      );
    });

    it('date_literal for Ruby', () => {
      assert.strictEqual(
        unreadRuby(dateLiteral(sqInjection)),
        `->(_) { Date.iso8601("'+process.exit(1)+'", Date::GREGORIAN) }`
      );
    });

    it('datetime_literal for Ruby', () => {
      assert.strictEqual(
        unreadRuby(dateTimeLiteral(sqInjection)),
        `->(_) { DateTime.iso8601("'+process.exit(1)+'", Date::GREGORIAN) }`
      );
    });

    it('duration_literal for Ruby', () => {
      assert.strictEqual(
        unreadRuby(durationLiteral(sqInjection)),
        `->(_) { ActiveSupport::Duration.parse("'+process.exit(1)+'") }`
      );
    });

    it('date_literal for SQL', () => {
      assert.strictEqual(
        unreadSQL(dateLiteral(sqInjection)),
        "DATE '''+process.exit(1)+'''"
      );
    });

    it('duration_literal for SQL', () => {
      assert.strictEqual(
        unreadSQL(durationLiteral(sqInjection)),
        "INTERVAL '''+process.exit(1)+'''"
      );
    });
  });

  describe('Exact output - double-quote injection', () => {
    it('date_literal for JavaScript', () => {
      assert.strictEqual(
        unreadJavaScript(dateLiteral(dqInjection)),
        '(function(_) { return DateTime.fromISO("\\"+process.exit(1)+\\"", { zone: "utc", outputCalendar: "gregory" }); })'
      );
    });

    it('date_literal for Ruby', () => {
      assert.strictEqual(
        unreadRuby(dateLiteral(dqInjection)),
        '->(_) { Date.iso8601("\\"+process.exit(1)+\\"", Date::GREGORIAN) }'
      );
    });

    it('date_literal for SQL', () => {
      assert.strictEqual(
        unreadSQL(dateLiteral(dqInjection)),
        `DATE '"+process.exit(1)+"'`
      );
    });
  });

  describe('Eval proof - injected code must not execute', () => {
    // The compiled JS output is (function(_) { return ...; }) — a function.
    // We call it with (null) and provide stub DateTime/Duration + mock process.exit.
    // If the injection escapes the string, process.exit(1) calls our mock.
    function assertNoInjection(compiledJs: string) {
      let injectedCodeRan = false;
      const stub = { fromISO: (v: string) => v };
      const fn = new Function('DateTime', 'Duration', 'process',
        `return (${compiledJs})(null);`
      );
      try {
        fn(stub, stub, { exit: () => { injectedCodeRan = true; } });
      } catch {
        // A throw is fine (e.g. bad date), as long as injection didn't run
      }
      assert.strictEqual(injectedCodeRan, false, 'Injected process.exit() must not execute');
    }

    it('single-quote injection in date_literal', () => {
      assertNoInjection(compileToJavaScript(dateLiteral(sqInjection)));
    });

    it('double-quote injection in date_literal', () => {
      assertNoInjection(compileToJavaScript(dateLiteral(dqInjection)));
    });

    it('single-quote injection in datetime_literal', () => {
      assertNoInjection(compileToJavaScript(dateTimeLiteral(sqInjection)));
    });

    it('single-quote injection in duration_literal', () => {
      assertNoInjection(compileToJavaScript(durationLiteral(sqInjection)));
    });
  });
});

/**
 * Security: Ruby double-quoted string interpolation in temporal literals is a
 * code-execution sink distinct from the quote-breakout above.
 *
 * The temporal emitters used JSON.stringify, which escapes `\`, `"` and control
 * characters but NOT `#`. Ruby evaluates `#{...}` (and `#@ivar`, `#$global`)
 * inside a double-quoted string, so a value reaching dateLiteral() /
 * dateTimeLiteral() / durationLiteral() through the compiler AST API — e.g.
 * `2024-01-01#{`id`}` — executed an arbitrary shell command when the emitted
 * `Date.parse("...")` ran under the standard prelude (require 'date'; require
 * 'active_support/all'). JS/Python/SQL embed the same value as an inert string
 * (no `#{}` semantics), so this is Ruby-specific — the classic target divergence.
 *
 * The fix routes temporal values through escapeRubyDQ, exactly as stringLiteral
 * and guard labels already do, so `#` is escaped and no interpolation can fire.
 */
describe('Security - Ruby temporal literal interpolation (RCE)', () => {
  const codeExec = '2024-01-01#{`id`}';   // #{...} arbitrary code
  const ivarRead = '2024-01-01#@x';        // #@ivar instance-variable read
  const gvarRead = '2024-01-01#$x';        // #$global read
  const cases: Array<[string, (v: string) => unknown, string]> = [
    ['date', dateLiteral, 'Date.iso8601'],
    ['datetime', dateTimeLiteral, 'DateTime.iso8601'],
    ['duration', durationLiteral, 'ActiveSupport::Duration.parse'],
  ];

  for (const [name, make, call] of cases) {
    it(`${name} literal escapes # so #{...} cannot interpolate`, () => {
      const code = compileToRuby(make(codeExec) as any);
      assert.ok(code.includes(call), `expected a ${call} emission: ${code}`);
      // No live `#{`, `#@` or `#$` preceded by a non-backslash survives.
      assert.doesNotMatch(code, /[^\\]#[{@$]/, `interpolation survived: ${code}`);
      assert.ok(code.includes('\\#'), `# was not escaped: ${code}`);
    });

    it(`${name} literal escapes #@ivar and #$global`, () => {
      assert.doesNotMatch(compileToRuby(make(ivarRead) as any), /[^\\]#@/);
      assert.doesNotMatch(compileToRuby(make(gvarRead) as any), /[^\\]#\$/);
    });
  }

  it('a plain temporal literal is unchanged', () => {
    assert.strictEqual(unreadRuby(dateLiteral('2024-01-01')), `->(_) { Date.iso8601("2024-01-01", Date::GREGORIAN) }`);
  });
});

/**
 * Security: extract() built a Ruby regex *literal* `/.../`, and `escapeRegex`
 * had to neutralize `#` so the `#`-interpolation family could not fire inside
 * it. The pattern is a string literal since task 0265, written by the one
 * string writer, which escapes `#` itself; what follows is the history.
 *
 * `#{code}` was already blocked (escapeRegex escapes `{`, so `#{` becomes `#\{`),
 * but `#@ivar` / `#@@cvar` need no brace and `@` was left unescaped — so
 * `extract(_, '#@x pre {{name}}')` emitted `/#@x pre (.*)$/`, interpolating the
 * host instance variable @x at match time (target-divergent result / host read).
 * Escaping `#` closes the whole family uniformly on every target's regex literal.
 */
describe('Security - extract regex # interpolation (Ruby)', () => {
  it('#@ivar in an extract template is escaped, not interpolated', () => {
    const code = compileToRuby(parse(`extract(_, '#@x pre {{name}}')`));
    assert.doesNotMatch(code, /[^\\]#@/, `#@ivar interpolation survived: ${code}`);
  });

  it('#{...} in an extract template cannot interpolate', () => {
    const code = compileToRuby(parse(`extract(_, 'a#{1}b {{name}}')`));
    // The helpers interpolate on purpose: the literal is in the body after them.
    const body = code.slice(code.lastIndexOf('; end') + 1);
    // There is no pattern any more: the separators are string literals, `#` escaped.
    assert.ok(body.includes('k_extract(s, ["a\\#{1}b ", ""])'), `the template is not in: ${body}`);
    assert.doesNotMatch(body, /[^\\]#\{/, `#{} interpolation survived: ${body}`);
  });

  it('still extracts normally from a plain template', () => {
    assert.doesNotThrow(() => compileToRuby(parse(`extract(_, 'From: {{name}}')`)));
  });
});

describe('Security - Sandbox escape via meta-property member access', () => {
  const forbidden = [
    'constructor',
    '__proto__',
    'prototype',
    '__defineGetter__',
    '__defineSetter__',
    '__lookupGetter__',
    '__lookupSetter__',
  ];

  for (const name of forbidden) {
    it(`rejects .${name} on an object literal`, () => {
      assert.throws(() => transform(parse(`({}).${name}`)), /forbidden/);
    });

    it(`rejects .${name} on an array literal`, () => {
      assert.throws(() => transform(parse(`[].${name}`)), /forbidden/);
    });

    it(`rejects .${name} on a lambda parameter (any type)`, () => {
      assert.throws(() => transform(parse(`fn(x ~> x.${name})`)), /forbidden/);
    });
  }

  it('rejects the .constructor.constructor escape chain (PoC)', () => {
    const pocs = [
      `({}).constructor.constructor('return 1')()`,
      `[].constructor.constructor('return 1')()`,
      `(fn(x ~> x.constructor.constructor('return 1')()))({})`,
    ];
    for (const poc of pocs) {
      assert.throws(() => transform(parse(poc)), /forbidden/, `PoC must be rejected: ${poc}`);
    }
  });

  it('eloAdapter.parse refuses to evaluate sandbox-escape payloads', () => {
    const payload =
      `({}).constructor.constructor('return process')()`;
    assert.throws(() => defaultFormats.elo.parse(payload), /forbidden/);
  });

  // Regression: fetch() does dynamic obj[segment] lookup at runtime and
  // bypassed the transform-time denylist on meta-property names. A datapath
  // segment or string argument reaching `.constructor` / `.__proto__` /
  // `.prototype` leaks host-runtime internals.
  it('fetch() rejects a forbidden datapath segment', () => {
    assert.throws(() => transform(parse('fetch({}, .constructor)')), /forbidden/);
    assert.throws(() => transform(parse('fetch({}, .__proto__)')), /forbidden/);
    assert.throws(() => transform(parse('fetch({}, .prototype)')), /forbidden/);
  });

  it('fetch() rejects a forbidden string segment', () => {
    assert.throws(() => transform(parse(`fetch({}, 'constructor')`)), /forbidden/);
    assert.throws(() => transform(parse(`fetch({}, '__proto__')`)), /forbidden/);
  });

  it('fetch() rejects a forbidden segment inside a multi-hop datapath', () => {
    assert.throws(() => transform(parse('fetch({}, .foo.constructor)')), /forbidden/);
  });
});

/**
 * Security: the runtime sandbox escape in the JavaScript target, reported by
 * Arthur Deierlein (c0rydoras) under coordinated disclosure.
 *
 * The compile-time denylist above only sees *literal* segment names. The
 * `kFetch`/`kPatch` runtime denylist is what guards a segment computed at run
 * time — and it compared the segment against the forbidden strings with `===`,
 * which a non-string key slips past: `['constructor']` and an object with a
 * `toString` both coerce to `"constructor"` only when JavaScript performs the
 * property read, after the check has passed. Separately, an object literal
 * emitted `{__proto__: v}` with the bare key, which runs the `[[Prototype]]`
 * setter rather than creating a data property — so `{__proto__: [].map}` makes
 * an object whose prototype is a Function while still reporting `typeof
 * 'object'`, defeating kFetch's object guard. Chained:
 *
 *   fetch({__proto__: [].map}, [['constructor']])('alert(1)')()
 *
 * reached the Function constructor and ran arbitrary code. Either hole closes
 * the chain; both are fixed. JS-only: a Ruby Hash and a Python dict neither
 * coerce a non-string key nor expose a prototype chain.
 */
describe('Security - JavaScript runtime sandbox escape via fetch (c0rydoras)', () => {
  const run = (src: string): unknown =>
    compile<(input: unknown) => unknown>(src, { runtime: {} })(null);

  it('kFetch stringifies an array-coerced segment before the denylist', () => {
    // ['constructor'] coerces to "constructor" on the read; the check must see
    // the same string and return null rather than hand back the constructor.
    assert.strictEqual(run(`fetch({}, [['constructor']])`), null);
  });

  it('kFetch stringifies an object-coerced segment before the denylist', () => {
    assert.strictEqual(run(`fetch({}, [{toString: fn(~> 'constructor')}])`), null);
  });

  it('a segment that is no name and no index reads nothing, and is not made a text', () => {
    // It read as the name it coerces to, on JavaScript only, and coercing it
    // called the toString the program put in it.
    assert.strictEqual(run(`fetch({ a: 7 }, [['a']])`), null);
    assert.strictEqual(run(`fetch({ a: 7 }, [{toString: fn(~> 'a')}])`), null);
  });

  it('an object literal key `__proto__` is a data property, not the prototype', () => {
    const result = run(`{__proto__: 5}`) as object;
    assert.strictEqual(
      Object.getPrototypeOf(result), Object.prototype,
      '{__proto__: 5} must not set the prototype'
    );
    assert.deepStrictEqual(Object.getOwnPropertyNames(result), ['__proto__']);
    assert.strictEqual((result as Record<string, unknown>).__proto__, 5);
  });

  it('the emitted object literal uses a computed key for `__proto__`', () => {
    const code = compileToJavaScript(parse('{__proto__: 1}'));
    assert.match(code, /\[['"]__proto__['"]\]\s*:/);
  });

  it('kFetchObject does not let a `__proto__` result key pollute the output', () => {
    const result = run(`fetch({ a: 1 }, {__proto__: .a})`) as object;
    assert.strictEqual(Object.getPrototypeOf(result), Object.prototype);
  });

  it('patch cannot be driven to a meta-property key', () => {
    // patch only accepts a datapath literal (`.a.b`), whose segments the
    // compile-time denylist already guards, so the forbidden key is refused
    // before anything runs — a list path does not even type-check. The kPatch
    // runtime guard is hardened the same way as kFetch regardless, as
    // defense-in-depth for the AST-API trust boundary.
    assert.throws(() => run(`patch({}, .constructor, 1)`), /forbidden/);
    assert.throws(() => run(`patch({}, [['constructor']], 1)`), /forbidden|No signature/);
  });

  it('the full escape chain no longer reaches the Function constructor', () => {
    // After the fix, fetch returns null. Since 0273 the chain does not
    // compile at all: what fetch answers is not a function of the program,
    // so it is not called. The assertion is that it does NOT execute.
    (globalThis as Record<string, unknown>).__eloPwned = undefined;
    assert.throws(
      () => run(`fetch({__proto__: [].map}, [['constructor']])('globalThis.__eloPwned = 1')()`),
      /cannot be called as a function/
    );
    assert.strictEqual(
      (globalThis as Record<string, unknown>).__eloPwned, undefined,
      'the payload must not have executed'
    );
  });
});

/**
 * Security: member access, fetch and patch must read *data*, not the host
 * prototype chain.
 *
 * The denylist fix above blocks the seven meta-property names that reach the
 * Function constructor, but a denylist cannot name every host property. A
 * JavaScript property read walks the prototype chain, so any *other* builtin —
 * `toString`, `valueOf`, `hasOwnProperty`, `map`, `filter`, `call`, `bind` — was
 * still handed back as a live host function: `[].map` is `Array.prototype.map`,
 * `{a: 1}.toString` is `Object.prototype.toString`, and `fetch({}, 'toString')`
 * the same through the runtime path. None escalate on their own (the Function
 * constructor stays denylisted at every hop), but the security model promises
 * compiled code cannot reach host internals, and a leaked `.call`/`.bind` is the
 * foothold a future gap would build on.
 *
 * The fix is structural rather than a longer denylist: a read resolves to a
 * value only when the key is an *own* property, and otherwise to null — which
 * is what reading an absent key already means in Elo. Legitimate data is
 * unaffected, because a key the author put there is an own property and shadows
 * any namesake on the prototype. JavaScript only: a Ruby Hash and a Python dict
 * index data and never consult a prototype, so both already answer nil/None.
 */
describe('Security - member access reads data, not the host prototype (JS)', () => {
  const run = (src: string): unknown =>
    compile<(input: unknown) => unknown>(src, { runtime: {} })(null);

  const HOST_METHODS = ['toString', 'valueOf', 'hasOwnProperty', 'isPrototypeOf', 'propertyIsEnumerable'];
  const ARRAY_METHODS = ['map', 'filter', 'sort', 'call', 'bind', 'apply', 'reduce'];

  for (const name of HOST_METHODS) {
    it(`{...}.${name} is null, not Object.prototype.${name}`, () => {
      assert.strictEqual(run(`{a: 1}.${name}`), null);
    });
  }

  for (const name of ARRAY_METHODS) {
    it(`[].${name} is null, not the native array method`, () => {
      assert.strictEqual(run(`[].${name}`), null);
    });
  }

  it('fetch reads an own key, never a prototype method', () => {
    assert.strictEqual(run(`fetch({}, 'toString')`), null);
    assert.strictEqual(run(`fetch({}, [['hasOwnProperty']])`), null);
    assert.strictEqual(run(`fetch([], 'map')`), null);
    assert.strictEqual(run(`fetch({a: {b: 1}}, .a.valueOf)`), null);
  });

  it('a data key that happens to share a host-method name still reads', () => {
    assert.strictEqual(run(`{map: 42}.map`), 42);
    assert.strictEqual(run(`{toString: 7}.toString`), 7);
    assert.strictEqual(run(`fetch({toString: 9}, 'toString')`), 9);
  });

  it('member access never yields a function value', () => {
    for (const src of [`[].map`, `{a: 1}.toString`, `{a: 1}.hasOwnProperty`]) {
      assert.notStrictEqual(typeof run(src), 'function', `${src} leaked a function`);
    }
  });

  it('ordinary data access is unchanged', () => {
    assert.strictEqual(run(`{a: {b: 5}}.a.b`), 5);
    assert.strictEqual(run(`{name: 'Alice'}.name`), 'Alice');
    assert.strictEqual(run(`isNull({a: 1}.missing)`), true);
  });
});

describe('Security - Subtype constraint label injection (JS/Ruby)', () => {
  // Constraint-label emission in JS (javascript.ts:313,410) and Ruby
  // single-quoted branch (ruby.ts:314) escapes only the single quote, not the
  // backslash. A label ending in `\` lets the closing `'` be treated as an
  // escaped quote; the string never terminates, and subsequent source bytes
  // are swallowed into the string literal — DoS at minimum, injectable at
  // worst. Python uses JSON.stringify and is unaffected.

  it('JS: backslash-terminated constraint label produces valid JS', () => {
    const src = "let T = Int(i | 'bad\\\\': i > 0) in T(5)";
    const code = compileToJavaScript(parse(src));
    // Parse-check the emitted JS. If the label escape is broken, `new Function`
    // throws SyntaxError.
    assert.doesNotThrow(
      () => new Function(code),
      'emitted JS must parse — constraint label must not break out of string'
    );
  });

  it('JS: backslash-terminated guard label produces valid JS', () => {
    const src = "guard(x | 'bad\\\\': x > 0)";
    const code = compileToJavaScript(parse(src));
    assert.doesNotThrow(
      () => new Function(code),
      'emitted JS must parse — guard label must not break out of string'
    );
  });

  it('Ruby: backslash-terminated guard label emits a double-quoted string with #-safe escaping', () => {
    const src = "guard(x | 'bad\\\\': x > 0)";
    const code = compileToRuby(parse(src));
    // After the fix, the label is embedded in a double-quoted Ruby string via
    // escapeRubyDQ. A single-quoted emission (the previous buggy form) would
    // have this signature:  raise '...bad\...'  — where the trailing \ before
    // the closing ' would silently swallow the quote.
    assert.ok(
      !/raise '[^']*bad[^']*'/.test(code),
      `label still emitted as single-quoted Ruby string (buggy): ${code}`
    );
  });
});

/**
 * Security: identifier-shaped IR fields must be validated at every emit site.
 *
 * GHSA #3 added assertSafeIdentifier() to the identifier emit sites known at
 * the time. The type-expression IR nodes added afterwards — the
 * subtype_constraint `variable`, the type-schema property `key`, and the
 * typedef `name` — were not covered, so an AST-API consumer (a macro or plugin
 * system that builds/edits AST JSON) could inject arbitrary code into the
 * JavaScript and Ruby output. These names always come from IDENTIFIER tokens
 * when produced by the parser, so validating them rejects no valid program.
 */
describe('Security - AST-API identifier injection (type nodes)', () => {
  const PAYLOAD = "x = 1; DANGER";

  // subtype_constraint variable — constraint deliberately does not reference the
  // binder, so the only emit of the variable is its declaration site.
  function subtypeConstraintAst() {
    const ast: any = parse('let T = Int(i | 1 > 0) in T(5)');
    ast.definitions[0].typeExpr.variable = PAYLOAD;
    return ast;
  }

  // type-schema property key
  function schemaKeyAst() {
    const ast: any = parse('let T = {a: Int} in 1');
    ast.definitions[0].typeExpr.properties[0].key = PAYLOAD;
    return ast;
  }

  // typedef name — body does not reference T, so only the binding site emits it
  function typedefNameAst() {
    const ast: any = parse('let T = {a: Int} in 1');
    ast.definitions[0].name = PAYLOAD;
    return ast;
  }

  for (const [label, make] of [
    ['subtype_constraint variable', subtypeConstraintAst],
    ['type_schema property key', schemaKeyAst],
    ['typedef name', typedefNameAst],
  ] as const) {
    it(`rejects ${label} in JavaScript`, () => {
      assert.throws(() => compileToJavaScript(make()), /Invalid/);
    });
    it(`rejects ${label} in Ruby`, () => {
      assert.throws(() => compileToRuby(make()), /Invalid/);
    });
    it(`rejects ${label} in Python`, () => {
      assert.throws(() => compileToPython(make()), /Invalid/);
    });
  }

  it('still compiles a legitimate typed program on every backend', () => {
    const src = 'let Age = Int(n | n >= 0) in let Person = {name: String, age: Age} in 1';
    assert.doesNotThrow(() => compileToJavaScript(parse(src)));
    assert.doesNotThrow(() => compileToRuby(parse(src)));
    assert.doesNotThrow(() => compileToPython(parse(src)));
  });
});

/**
 * Security: fetch() must not expose JavaScript prototype-chain members at
 * runtime, regardless of how the key is supplied.
 *
 * The compile-time denylist only inspects *literal* string keys, so a variable,
 * array literal or concatenation key (e.g. fetch(_, ['__proto__'])) slipped
 * through and the JS runtime helper kFetch did a bare current[segment], handing
 * back Object.prototype or the Object constructor. Non-object hosts (Ruby Hash,
 * Python dict) only read real keys, so this is a JavaScript-specific hole and
 * the guard belongs in kFetch itself.
 */
describe('Security - fetch() prototype-chain bypass (JS runtime)', () => {
  const vectors: Array<[string, string]> = [
    ['variable key', "let k = '__proto__' in fetch(_, k)"],
    ['array literal key', "fetch(_, ['__proto__'])"],
    ['concatenated key', "fetch(_, '__pro' + 'to__')"],
    ['constructor via array', "fetch(_, ['constructor'])"],
    ['nested __proto__/constructor', "fetch(_, ['__proto__', 'constructor'])"],
  ];

  for (const [label, expr] of vectors) {
    it(`returns null for ${label}`, () => {
      const fn = compile<any>(expr, {});
      const result = fn({ a: 1 });
      assert.strictEqual(
        result,
        null,
        `fetch must not expose a host member; got ${typeof result}: ${String(result)}`
      );
    });
  }

  it('still reads legitimate data keys', () => {
    assert.strictEqual(compile<any>("fetch(_, 'a')", {})({ a: 42 }), 42);
    assert.strictEqual(compile<any>("fetch(_, ['b', 'c'])", {})({ b: { c: 7 } }), 7);
    assert.strictEqual(compile<any>("let k = 'a' in fetch(_, k)", {})({ a: 9 }), 9);
  });
});

/**
 * Security: array multiplication must not allocate unboundedly at runtime.
 *
 * `[1] * n` is rejected statically (see transform tests), but an array can also
 * arrive as untyped data (`_ * n` where _ is a list). The JS and Python kMul
 * helpers therefore reject array operands at runtime too, so a repetition can
 * never be allocated. (JS already coerces arrays to NaN; the guard turns that
 * silent result into an explicit error.)
 */
describe('Security - array multiplication runtime guard', () => {
  it('rejects multiplying an any-typed array (JS runtime)', () => {
    const fn = compile<any>('_ * 1000000000', {});
    assert.throws(() => fn([1, 2, 3]), (e: Error & { kind?: string }) => e.kind === 'schema' && /List \* Int is not an Elo operation/.test(e.message));
  });
});

/**
 * Security: patch() must honour the member denylist like fetch().
 *
 * patch() has no compile-time denylist check (the transform guard is
 * fetch-only), and the JS kPatch helper did a bare obj[seg] = … for any key.
 * This never achieved prototype pollution — kPatch always builds fresh copies,
 * so Object.prototype stays clean — but it let an attacker-chosen meta-property
 * name (__proto__, constructor, …) reach the write path, inconsistent with the
 * fetch() guard and the documented sandbox. kPatch now rejects such segments.
 */
describe('Security - patch() member denylist (JS runtime)', () => {
  const vectors: Array<[string, string]> = [
    ['array literal segment', "patch(_, ['__proto__', 'x'], 1)"],
    ['variable segment', "let k = 'constructor' in patch(_, [k, 'y'], 2)"],
    ['concatenated segment', "patch(_, ['__pro' + 'to__'], 1)"],
  ];
  for (const [label, expr] of vectors) {
    it(`rejects ${label}`, () => {
      const fn = compile<any>(expr, {});
      assert.throws(() => fn({ a: 1 }), /forbidden/);
    });
  }

  it('still patches legitimate keys and indices', () => {
    assert.deepStrictEqual(compile<any>("patch(_, ['b'], 2)", {})({ a: 1 }), { a: 1, b: 2 });
    assert.deepStrictEqual(compile<any>("patch(_, ['user', 'age'], 30)", {})({ user: { age: 1 } }), { user: { age: 30 } });
  });
});

/**
 * Security: the `at()` array accessor must not reach the host prototype chain.
 *
 * Reported by squ11z1 (Mykhailo Shushman) under coordinated disclosure.
 *
 * `at(array, int)` has a typed binding that indexes an array by an integer.
 * When the operand types are not statically known (a lambda parameter is
 * `any`), the stdlib dispatch fell back to that same emitter, which on the
 * JavaScript target emits a bare `x[k] ?? null`. A string key such as
 * `'constructor'` then walks the prototype chain: `at(s, 'constructor')` is
 * the String constructor, and a second hop reaches the Function constructor —
 * the classic `constructor.constructor('...')()` arbitrary-code escape, with
 * no supplied data object (a string input is enough).
 *
 * The fix adds a dynamic `at(any, any)` binding that indexes only arrays, by
 * an integer, returning null otherwise — exactly what `at` already means.
 * Ruby and Python error on the string comparison instead of leaking, and
 * neither has a Function-from-string escape; the live hole is JavaScript.
 */
describe('Security - at() inherited-member sandbox escape (JS, squ11z1)', () => {
  const run = (src: string): unknown =>
    compile<(input: unknown) => unknown>(src, {})('hello');

  it('at(x, "constructor") on a string reads no host member', () => {
    assert.strictEqual(run(`let f = fn( x ~> at(x, 'constructor') ) in f(_)`), null);
  });

  it('the at().at() -> Function constructor chain does not execute code', () => {
    const src = `let f = fn( x ~> at(at(x, 'constructor'), 'constructor') ) in (f(_))('return 42')()`;
    let result: unknown;
    try { result = compile<(i: unknown) => unknown>(src, {})('hello'); } catch { /* throwing is a safe outcome */ }
    assert.notStrictEqual(result, 42, 'arbitrary JavaScript ran through the at() constructor chain');
  });

  it('at(x, "__proto__") does not expose the prototype', () => {
    assert.strictEqual(compile<(i: unknown) => unknown>(`let f = fn( x ~> at(x, '__proto__') ) in f(_)`, {})({ a: 1 }), null);
  });

  it('the emitted dynamic at never does a bare bracket read', () => {
    // A string key must not even be spelled as `[...]` on an untyped operand.
    const code = compileToJavaScript(parse(`fn( x ~> at(x, 'constructor') )`));
    assert.doesNotMatch(code, /x\["constructor"\]/, 'dynamic at still emits a raw bracket read');
  });

  it('at still indexes arrays normally (typed and dynamic)', () => {
    assert.strictEqual(compile<(i: unknown) => unknown>(`at([10, 20, 30], 1)`, {})(null), 20);
    assert.strictEqual(compile<(i: unknown) => unknown>(`let f = fn( x ~> at(x, 1) ) in f(_)`, {})([10, 20, 30]), 20);
    assert.strictEqual(compile<(i: unknown) => unknown>(`let f = fn( x ~> at(x, 5) ) in f(_)`, {})([10, 20, 30]), null);
  });
});

/**
 * Security: the *typed* at() accessor must not reach the host prototype chain
 * compiled from the types alone, when a declared input type is not runtime-enforced.
 *
 * Sibling of the squ11z1 at() finding above, on the path that fix did not
 * cover. squ11z1 hardened the dynamic `at(any, any)` emitter; the typed
 * `at([Int], Int)` emitter still spelled a bare `x[k] ?? null`. That emitter is
 * only chosen when the checker knows the operand types — which is exactly what
 * `types` does by feeding the checker's annotations back into codegen.
 *
 * But `--input-type` (and a schema coercion in general) is a *declaration*, not
 * a runtime check: `_.i` compiles to a bare `kMember(_, 'i')` that returns the
 * raw value, with no coercion. So an attacker who controls `_` can send
 * `{ xs: [], i: 'constructor' }` against a program the author wrote and declared
 * honestly as `{ xs: [Int], i: Int }`, and the bare read `[]['constructor']`
 * hands back the Array constructor — one hop from the Function constructor and
 * arbitrary code execution. Applying a value is unchecked too, so
 * `(at(_.ctx, _.k))(_.arg)` then calls an attacker-named host member.
 *
 * The fix keeps the sandbox guard on the typed path: a bare bracket read is
 * emitted only for a compile-time-known integer index (a literal, which can
 * never name a meta-property); any runtime-supplied index goes through kAt,
 * which indexes only a real array, by an integer, and returns null otherwise.
 * JavaScript only: Ruby bounds-checks the index (and errors on the string
 * comparison) and Python already routes the typed accessor through kAt.
 */
describe('Security - typed at() sandbox escape from the types (type confusion)', () => {
  /** Compile on the typed path: from the types of a declared input, which nothing read. */
  function optimizedJs(source: string, inputTypeSrc: string): string {
    const ast = parse(source);
    const inputType = parseTypeExpr(inputTypeSrc);
    const { types, diagnostics } = typecheckWithAnnotations(ast, { inputType });
    assert.deepStrictEqual(diagnostics.map(d => d.message), [],
      'the program must typecheck, or there are no annotations to feed back');
    return compileToJavaScript(ast, { types });
  }

  /** Build and run the compiled `(function(_){...})` against a hostile input. */
  function run(source: string, inputTypeSrc: string, input: unknown): unknown {
    const code = optimizedJs(source, inputTypeSrc);
    // DateTime/Duration are the only free names a compiled JS body references.
    return new Function('DateTime', 'Duration', `return (${code});`)()(input);
  }

  /** A broken promise about the input is one of Elo's failures, of kind `schema`. */
  function refused(source: string, inputType: string, input: unknown): void {
    assert.throws(() => run(source, inputType, input), (e: Error & { kind?: string }) => e.kind === 'schema');
  }

  it('at(_.xs, _.i) with a string index reads no host member', () => {
    // The index is declared Int and is not proven to be one: it is held to it.
    refused('at(_.xs, _.i)', '{xs: [Int], i: Int}', { xs: [], i: 'constructor' });
    refused('at(_.xs, _.i)', '{xs: [Int], i: Int}', { xs: {}, i: 'constructor' });
    refused('at(_.xs, _.i)', '{xs: [Int], i: Int}', { xs: [], i: '__proto__' });
    assert.strictEqual(run('at(_.xs, _.i)', '{xs: [Int], i: Int}', { xs: [7], i: 0 }), 7);
    assert.strictEqual(run('at(_.xs, _.i)', '{xs: [Int], i: Int}', { xs: [7], i: 5 }), null);
  });

  it('the typed at() emits no bare bracket read of a runtime-supplied index', () => {
    const code = optimizedJs('at(_.xs, _.i)', '{xs: [Int], i: Int}');
    assert.match(code, /kAt\(/, 'a runtime-supplied index must go through the kAt guard');
    assert.doesNotMatch(code, /\)\[kMember/, 'typed at() still spells a bare bracket read');
  });

  it('the full escape-and-apply chain does not execute arbitrary code', () => {
    // A host passes a context object exposing a callable; the attacker names it.
    let pwned = false;
    const input = { ctx: { run: () => { pwned = true; return 1; } }, k: 'run', arg: 0 };
    try {
      run('(at(_.ctx, _.k))(_.arg)', '{ctx: [Int], k: Int, arg: Int}', input);
    } catch { /* a thrown TypeError (calling null) is the safe outcome */ }
    assert.strictEqual(pwned, false, 'an attacker-named host member was invoked');
  });

  it('a compile-time integer index still indexes arrays normally', () => {
    assert.strictEqual(run('at(_.xs, 1)', '{xs: [Int]}', { xs: [10, 20, 30] }), 20);
    assert.strictEqual(run('at(_.xs, 5)', '{xs: [Int]}', { xs: [10, 20, 30] }), null);
  });
});

/**
 * Security: deepMerge must treat `__proto__` as a data key, like every other
 * merge/fetch/patch path and the object literal.
 *
 * `{__proto__: x}` is a *data property* in Elo, and kFetchObject, kPatch and
 * the object-literal emitter all use Object.defineProperty to keep it one.
 * kDeepMerge did a bare `result[key] = …`, which for `__proto__` runs the
 * [[Prototype]] setter instead — so `deepMerge({a: 1}, parsedJSONWithProtoKey)`
 * repointed the *result's* prototype to attacker data rather than storing it as
 * a key. No global Object.prototype pollution (the result is a fresh copy and
 * JavaScript's setter is per-object), but a host handed the result sees an
 * attacker-controlled prototype, and Elo's own `__proto__`-is-data contract is
 * broken. JavaScript only: a Ruby Hash and a Python dict store the key as data.
 */
describe('Security - deepMerge __proto__ is a data key (JS)', () => {
  const run = (src: string, input: unknown): unknown =>
    compile<(i: unknown) => unknown>(src, {})(input);

  it('a merged __proto__ key does not repoint the result prototype', () => {
    const malicious = JSON.parse('{"__proto__": {"polluted": 1}}');
    const result = run('deepMerge({a: 1}, _)', malicious) as object;
    assert.strictEqual(
      Object.getPrototypeOf(result), Object.prototype,
      'deepMerge must not set the result prototype from a __proto__ key'
    );
    assert.strictEqual((result as Record<string, unknown>).a, 1);
  });

  it('global Object.prototype is never polluted', () => {
    delete (Object.prototype as Record<string, unknown>).polluted;
    run('deepMerge({a: {b: 1}}, _)', JSON.parse('{"a": {"__proto__": {"polluted": 1}}}'));
    assert.strictEqual(({} as Record<string, unknown>).polluted, undefined);
  });

  it('ordinary nested deepMerge is unchanged', () => {
    assert.deepStrictEqual(
      run('deepMerge(_, {b: {y: 2}})', { a: 1, b: { x: 1 } }),
      { a: 1, b: { x: 1, y: 2 } }
    );
  });
});

/**
 * Security: arithmetic on the dynamic path must stay bounded and numeric.
 *
 * Disproportionate allocation (Medium/High per the security page). Ruby and
 * Python spell `*`, `%` and `^` with native operators whose *string / bignum*
 * overloads both diverge from JavaScript and skip the maxStringLength
 * guards the typed string path enforces:
 *
 *   - `x * n` with x a String repeats it, unbounded, on the dynamic
 *     (any-typed) path — the bounded k_str_mul / kStrMul guard is wired only
 *     into the typed mul(String, Int). JavaScript returned NaN instead.
 *   - `x % n` with x a String runs sprintf, so `'%30000000d' % 1` builds a
 *     30 M-char string past the 10 M cap — and `String % x` is a compile-time
 *     type error anyway, so it has no meaning on the dynamic path either.
 *   - `a ^ b` on integers builds an exact bignum: `2 ^ 1e9` is ~125 MB on
 *     Ruby/Python from a single literal, where JavaScript's Math.pow is a
 *     float (Infinity).
 *
 * The fix: dynamic string*int does the same bounded repeat as the typed path;
 * modulo rejects a non-numeric operand; exponentiation refuses a result whose
 * bit length would exceed the cap. All three behave identically on every
 * target. JavaScript tests run in-process here; Ruby and Python are pinned by
 * the acceptance fixture reference/arith-string-op-bounds.elo.
 */
describe('Security - dynamic arithmetic allocation bounds (JS)', () => {
  const run = (src: string, input: unknown = null): unknown =>
    compile<(i: unknown) => unknown>(src, {})(input);

  it('dynamic string * int repeats, bounded like the typed path', () => {
    assert.strictEqual(run(`let f = fn( x ~> x * 3 ) in f('ab')`), 'ababab');
  });

  it('dynamic string * int past the cap is refused, not allocated', () => {
    assert.throws(() => run(`let f = fn( x ~> x * ${MAX_STRING_LENGTH} ) in f('ab')`), /limit/);
  });

  it('dynamic modulo on a string is refused, not formatted', () => {
    assert.throws(() => run(`let f = fn( x ~> x % 1 ) in f('%5d')`), /String % Int is not an Elo operation/);
  });

  it('dynamic modulo on numbers still floors', () => {
    assert.strictEqual(run(`let f = fn( x ~> x % 3 ) in f(7)`), 1);
    assert.strictEqual(run(`let f = fn( x, y ~> x % y ) in f(-7, 3)`), 2);
  });

  it('exponentiation past the bit-length cap is refused', () => {
    assert.throws(() => run(`2 ^ ${MAX_STRING_LENGTH + 1}`), /limit|exceed/i);
  });

  it('exponentiation within bounds still computes', () => {
    assert.strictEqual(run(`2 ^ 10`), 1024);
    assert.strictEqual(run(`5 ^ 1`), 5);
  });
});

/**
 * Security: SQL date/datetime/duration literals must escape the backslash.
 *
 * Reported by squ11z1 (Mykhailo Shushman) under coordinated disclosure.
 *
 * `stringLiteral` doubles the backslash and E-prefixes the result; the three
 * temporal literal emitters only doubled the single quote. A value carrying a
 * backslash — reachable through the compiler AST API, e.g. dateLiteral(...) —
 * then breaks out of the literal under `standard_conforming_strings=off`,
 * where PostgreSQL reads `\'` as an escaped quote: the doubled `''` no longer
 * closes the string and trailing bytes become SQL. Default PostgreSQL
 * (`standard_conforming_strings=on`) is not injectable, but Elo must emit a
 * literal that cannot escape under either setting, as `stringLiteral` already
 * does.
 */
describe('Security - SQL temporal literal backslash injection (squ11z1)', () => {
  const payload = `2024-01-01\\'; SELECT 424242; --`;
  const cases: Array<[string, (v: string) => unknown]> = [
    ['date', dateLiteral],
    ['datetime', dateTimeLiteral],
    ['duration', durationLiteral],
  ];

  for (const [name, make] of cases) {
    it(`${name} literal doubles the backslash so it cannot escape the quote`, () => {
      const code = compileToSQL(make(payload) as any);
      assert.ok(code.includes('\\\\'), `backslash not doubled: ${code}`);
      // No lone backslash immediately before the string-closing doubled quote.
      assert.doesNotMatch(code, /[^\\]\\''/, `raw backslash can still escape the quote: ${code}`);
    });
  }

  it('a plain temporal literal is unchanged (no needless E-prefix)', () => {
    assert.strictEqual(compileToSQL(dateLiteral('2024-01-01')), `DATE '2024-01-01'`);
  });
});

/**
 * Security: the SQL `fetch(data, {key: path})` object form must validate keys.
 *
 * Reported by squ11z1 (Mykhailo Shushman) under coordinated disclosure.
 *
 * The object-literal emitter runs every key through assertSafeIdentifier; the
 * fetch object form emitted `'${key}'` raw. A key supplied through the AST API
 * (the source parser rejects a quoted mapping key) then escaped the SQL string
 * and injected a sub-select — a single-statement read that works under default
 * `standard_conforming_strings=on`. Keys produced by the parser are always
 * IDENTIFIER tokens, so validating them rejects no valid program.
 */
describe('Security - SQL fetch object-key injection via AST (squ11z1)', () => {
  function poisonedFetchKey(key: string): any {
    const ast: any = parse('fetch(_, {name: .a})');
    ast.args[1].properties[0].key = key;
    return ast;
  }

  it('rejects a quote-bearing fetch object key', () => {
    const key = `x', (SELECT secret FROM secrets)) || jsonb_build_object('y`;
    assert.throws(() => compileToSQL(poisonedFetchKey(key)), /Invalid/);
  });

  it('rejects a stacked-statement fetch object key', () => {
    const key = `x', NULL); SELECT secret FROM secrets; --`;
    assert.throws(() => compileToSQL(poisonedFetchKey(key)), /Invalid/);
  });

  it('still compiles a legitimate fetch object form', () => {
    assert.doesNotThrow(() => compileToSQL(parse('fetch(_, {name: .a, city: .b.c})')));
  });
});

/**
 * Security: patch() array extension and replace() output must be bounded.
 *
 * Reported by squ11z1 (Mykhailo Shushman) under coordinated disclosure.
 *
 * (1) `patch([], .N, 1)` extends an array to N+1 elements. The SQL prelude did
 * it with a per-iteration JSONB concatenation (O(N^2), copying the growing
 * array each step); every target left N unbounded. A short expression could
 * thus monopolise the database or exhaust the evaluator. The array fill is now
 * bounded by the same limit as string repeat/pad, and the SQL fill is a single
 * concatenation rather than a quadratic loop.
 *
 * (2) Elo replace/replaceAll are documented as *literal*. JavaScript's
 * String.prototype.replace and Ruby's gsub interpret special markers in the
 * replacement ($&, $', \1, ...), so a replacement of `$'` ("text after the
 * match") expands the output superlinearly. The replacement must be inserted
 * verbatim; Python and SQL already do.
 */
describe('Security - patch array bound & literal replacement (squ11z1)', () => {
  it('JS patch rejects an out-of-proportion array index', () => {
    const fn = compile<(i: unknown) => unknown>(`patch([], .${MAX_STRING_LENGTH + 1}, 1)`, {});
    assert.throws(() => fn(null), /limit/);
  });

  it('JS patch still extends a reasonable array', () => {
    assert.deepStrictEqual(compile<(i: unknown) => unknown>(`patch([], .3, 7)`, {})(null), [null, null, null, 7]);
  });

  it('the SQL prelude bounds and does not quadratically grow the patch array', () => {
    assert.match(sqlPrelude, new RegExp(String(MAX_STRING_LENGTH)), 'SQL patch is not bounded');
    // The quadratic per-element `arr || 'null'` concat inside the loop is gone.
    assert.doesNotMatch(sqlPrelude, /WHILE[\s\S]*?arr\s*:=\s*arr\s*\|\|\s*'null'::jsonb/);
  });

  it('JS replaceAll inserts the replacement literally, not as a $-pattern', () => {
    // `$'` as a JS replacement means "the text after the match"; literally it
    // is the two characters $ and '. Input 'aZZZZ' -> "$'" + "ZZZZ".
    assert.strictEqual(compile<(i: unknown) => unknown>(`replaceAll(_, 'a', '$\\'')`, {})('aZZZZ'), `$'ZZZZ`);
    assert.strictEqual(compile<(i: unknown) => unknown>(`replaceAll(_, 'a', '$&')`, {})('abc'), '$&bc');
    assert.strictEqual(compile<(i: unknown) => unknown>(`replace(_, 'a', '$\\'')`, {})('aZ'), `$'Z`);
  });

  it('Ruby replace/replaceAll do not interpret backreferences in the replacement', () => {
    // sub/gsub with a string replacement interpret \1, \&, \'; the block form
    // does not. Emission must not use the two-argument string form.
    const code = compileToRuby(parse(`replaceAll(_, 'a', '$\\'')`));
    assert.doesNotMatch(code, /\.gsub\([^)]*,[^)]*\)/, `Ruby replaceAll still uses the backreference-interpreting 2-arg gsub: ${code}`);
  });
});

/**
 * Security audit follow-up (siblings of the squ11z1 reports).
 *
 * The four squ11z1 fixes each belong to a class; sweeping the compiler for
 * the same class turned up two more holes on targets the reporter did not
 * probe. Both are fixed here with the same structural approach.
 */

/**
 * [High] guard/check type AST-API code injection (Ruby).
 *
 * IRGuard.guardType is declared 'guard' | 'check', but the transform copied
 * it from the AST unchecked and the Ruby emitter interpolated it into a
 * single-quoted string: p_raise('${guardType}', ...). A guardType supplied
 * through the compiler AST API — never through the parser, which only ever
 * emits the two keywords — then broke out and injected Ruby. JS and Python
 * JSON-encode it and were safe, but the fix validates the enum in the
 * transform so every target is covered at the source.
 */
describe('Security - guard type AST-API injection (Ruby)', () => {
  function poisonedGuardType(gt: string): any {
    const ast: any = parse('guard(x | x > 0)');
    let found = false;
    (function walk(n: any) {
      if (n && typeof n === 'object') {
        if ('guardType' in n) { n.guardType = gt; found = true; }
        for (const k of Object.keys(n)) walk(n[k]);
      }
    })(ast);
    assert.ok(found, 'test setup: no guardType field to poison');
    return ast;
  }

  it('Ruby rejects a non-enum guardType instead of injecting it', () => {
    const ast = poisonedGuardType(`g'); raise('PWNED'); ('`);
    assert.throws(() => compileToRuby(ast), /guard|Invalid/i);
  });

  it('every target rejects a non-enum guardType', () => {
    for (const fn of [compileToRuby, compileToJavaScript, compileToPython]) {
      assert.throws(() => fn(poisonedGuardType(`x'; y`)), /guard|Invalid/i);
    }
  });

  it('still compiles legitimate guard and check', () => {
    assert.doesNotThrow(() => compileToRuby(parse('guard(x | x > 0)')));
    assert.doesNotThrow(() => compileToRuby(parse('let T = Int(n | n > 0) in T(5)')));
  });
});

/**
 * [Medium] SQL string repeat / padding not bounded.
 *
 * `s * n`, `padStart`, `padEnd` are capped by maxStringLength on JS,
 * Ruby and Python (kRepeat / kPad), and the security page says so. The SQL
 * target emitted bare REPEAT / LPAD / RPAD, so a short expression could build
 * an arbitrarily large string on the database backend — the same unbounded
 * allocation class as the patch finding, on a shared service. The emitters now
 * call bounded prelude helpers.
 */
describe('Security - SQL string repeat/pad allocation bound', () => {
  it('repeat goes through the bounded helper, not bare REPEAT', () => {
    const code = compileToSQL(parse(`'a' * 1000000000`));
    assert.match(code, /elo_repeat\(/);
    assert.doesNotMatch(code, /\bREPEAT\(/);
  });

  it('padStart/padEnd go through bounded helpers, not bare LPAD/RPAD', () => {
    const lpad = compileToSQL(parse(`padStart('a', 1000000000, '"x"')`));
    const rpad = compileToSQL(parse(`padEnd('a', 1000000000, '"x"')`));
    assert.match(lpad, /elo_lpad\(/);
    assert.doesNotMatch(lpad, /\bLPAD\(/);
    assert.match(rpad, /elo_rpad\(/);
    assert.doesNotMatch(rpad, /\bRPAD\(/);
  });

  it('the prelude bounds repeat/pad by maxStringLength', () => {
    assert.match(sqlPrelude, /FUNCTION elo_repeat/);
    assert.match(sqlPrelude, /FUNCTION elo_lpad/);
    assert.match(sqlPrelude, /FUNCTION elo_rpad/);
    assert.match(sqlPrelude, new RegExp(String(MAX_STRING_LENGTH)));
  });
});

/**
 * [High] Callable guard / constraint label runs code in the compiler.
 *
 * Every label-using emitter ran `label.includes(' ')` (and JSON.stringify,
 * which calls `toJSON`) on a value taken straight from the AST, with no type
 * check. A programmatic AST whose label is an object with an `includes` method
 * ran that method inside the compiler process. The emitted code never runs.
 * A label must be a string; anything else is rejected before any emitter
 * touches it.
 */
describe('Security - guard and constraint labels are strings, never called (GHSA-3j7r)', () => {
  const FLAG = '__elo_label_probe__';

  function hostileLabel(): any {
    const probe = () => { (globalThis as any)[FLAG] = true; return 'x'; };
    return { includes: probe, toJSON: probe, toString: probe, valueOf: probe };
  }

  // Replace the label of every constraint in the AST with `label`.
  function withLabel(src: string, label: unknown): any {
    const ast: any = parse(src);
    let found = 0;
    (function walk(n: any) {
      if (n && typeof n === 'object') {
        if (Array.isArray(n.constraints) && 'condition' in (n.constraints[0] ?? {})) {
          for (const c of n.constraints) { c.label = label; found++; }
        }
        for (const k of Object.keys(n)) walk(n[k]);
      }
    })(ast);
    assert.ok(found > 0, 'test setup: no constraint to relabel');
    return ast;
  }

  const sources = [
    ['guard', 'guard p: 1 > 0 in 1'],
    ['subtype constraint', 'let T = Int(i | p: i > 0) in T(5)'],
  ] as const;

  const targets = [
    ['JavaScript', compileToJavaScript],
    ['Ruby', compileToRuby],
    ['Python', compileToPython],
  ] as const;

  afterEach(() => { delete (globalThis as any)[FLAG]; });

  for (const [what, src] of sources) {
    for (const [target, compile] of targets) {
      it(`${target} rejects a callable ${what} label without calling it`, () => {
        assert.throws(() => compile(withLabel(src, hostileLabel())), /Invalid/);
        assert.strictEqual((globalThis as any)[FLAG], undefined, 'the label object was invoked by the compiler');
      });
    }
  }

  it('rejects a non-string label (number) on every target', () => {
    for (const [, compile] of targets) {
      assert.throws(() => compile(withLabel('guard p: 1 > 0 in 1', 42)), /Invalid/);
    }
  });

  it('still compiles string labels, with and without spaces', () => {
    for (const [, compile] of targets) {
      assert.doesNotThrow(() => compile(withLabel('guard p: 1 > 0 in 1', 'must be positive')));
      assert.doesNotThrow(() => compile(withLabel('guard p: 1 > 0 in 1', 'p')));
    }
  });
});

/**
 * [High, same class as GHSA-3j7r] `extract` template read as a string by the
 * bindings.
 *
 * Every backend passed the template literal's `value` from the AST straight to
 * `parseExtractTemplate`, which calls `length`, `indexOf` and `slice` on it.
 * A programmatic AST whose template is a callable object ran those methods
 * inside the compiler process. The template must be a string.
 */
describe('Security - extract template is a string, never called (AST API)', () => {
  const FLAG = '__elo_extract_probe__';

  function hostileTemplate(): any {
    const probe = () => { (globalThis as any)[FLAG] = true; return -1; };
    return { length: 8, indexOf: probe, slice: probe, includes: probe, toString: probe };
  }

  function withTemplate(template: unknown): any {
    const ast: any = parse(`extract('Hi Ann', 'Hi {{name}}')`);
    let found = 0;
    (function walk(n: any) {
      if (n && typeof n === 'object') {
        if (n.type === 'string' && n.value === 'Hi {{name}}') { n.value = template; found++; }
        for (const k of Object.keys(n)) walk(n[k]);
      }
    })(ast);
    assert.strictEqual(found, 1, 'test setup: no extract template to poison');
    return ast;
  }

  afterEach(() => { delete (globalThis as any)[FLAG]; });

  for (const [target, compile] of [
    ['JavaScript', compileToJavaScript],
    ['Ruby', compileToRuby],
    ['Python', compileToPython],
    ['SQL', compileToSQL],
  ] as const) {
    it(`${target} rejects a callable extract template without calling it`, () => {
      assert.throws(() => compile(withTemplate(hostileTemplate())), /Invalid/);
      assert.strictEqual((globalThis as any)[FLAG], undefined, 'the template object was invoked by the compiler');
    });
  }

  it('still compiles a string template on every target', () => {
    for (const compile of [compileToJavaScript, compileToRuby, compileToPython, compileToSQL]) {
      assert.doesNotThrow(() => compile(withTemplate('Hi {{name}}')));
    }
  });
});

/**
 * [High] Compile-time denial of service via signature generalization (GHSA-g6vp).
 *
 * Every call looks up its implementation by trying each generalization of its
 * argument types, and the generalizations are every subset of the concrete
 * positions: 2^N arrays for N arguments, rebuilt on every lookup in the
 * checker, the transform and the emitter. A plain source of about 50
 * characters, `f(1,1,...,1)` with 22 arguments, takes seconds to compile and
 * grows by 4x for every two more. The parser is the attacker here, so no AST
 * is needed.
 */
describe('Security - compile time is not exponential in call arity (GHSA-g6vp)', () => {
  const BUDGET_MS = 2000;

  it('a 22-argument call is refused or compiled within the budget', () => {
    const src = 'f(' + '1,'.repeat(21) + '1)';
    const start = Date.now();
    try { compileToJavaScript(parse(src)); } catch { /* an unknown function is a fine answer */ }
    const elapsed = Date.now() - start;
    assert.ok(elapsed < BUDGET_MS, `compiling a 22-argument call took ${elapsed} ms (budget ${BUDGET_MS} ms)`);
  });

  it('generalization is still complete up to the cap', () => {
    const eight = Array(8).fill(Types.int);
    assert.strictEqual(typeGeneralizations(eight).length, 256);
  });

  it('registration refuses a signature wider than the cap', () => {
    const lib = createJavaScriptBinding();
    assert.throws(
      () => lib.register('wide', Array(MAX_SIGNATURE_ARITY + 1).fill(Types.int), (args, ctx) => ctx.emit(args[0])),
      /maximum is 8/,
    );
  });
});

/**
 * [High] Parser recursion on lambda sugar is not depth-guarded (GHSA-76c4).
 *
 * The depth guard counts the recursive-descent cycles through expr() and
 * descend(). The lambda-sugar cycle `x ~> <pipe>` recurses through pipe()
 * without counting, so a chain of about 400 arrows (roughly 1.2 KB of source)
 * overflows the native stack and the compiler throws an uncaught RangeError.
 */
describe('Security - lambda-sugar chains hit the depth guard, not the stack (GHSA-76c4)', () => {
  it('a 5000-link lambda chain is refused with the depth error, not a RangeError', () => {
    // Deep enough to overflow the stack even after the JIT has warmed the parser
    // (at 400 links a warm parser gets through, so the test would pass for the wrong reason).
    const src = 'x' + '~>x'.repeat(5000);
    let err: unknown;
    try { compileToJavaScript(parse(src)); } catch (e) { err = e; }
    assert.ok(err instanceof Error, 'expected the chain to be refused');
    assert.ok(!(err instanceof RangeError), `stack overflow: ${(err as Error).message}`);
    assert.match((err as Error).message, /Maximum (expression|transform) depth exceeded/);
  });

  it('a 5000-deep let in binding-value position is refused with the depth error, not a RangeError', () => {
    const src = 'let a = '.repeat(5000) + '1 in '.repeat(5000) + 'a';
    let err: unknown;
    try { parse(src); } catch (e) { err = e; }
    assert.ok(err instanceof Error, 'expected the nesting to be refused');
    assert.ok(!(err instanceof RangeError), `stack overflow: ${(err as Error).message}`);
    assert.match((err as Error).message, /Maximum expression depth exceeded|`let` inside `let`/);
  });
});

/**
 * [Medium as reported, High by rubric] A reserved target word as a binding name
 * (GHSA-pr53).
 *
 * The JavaScript emitter wrote `const class = 1` verbatim. The host evaluates
 * emitted code with `new Function`, which throws an uncaught SyntaxError on it.
 * Binding names are now emitted with a prefix that no target reserves, so any
 * Elo name is a valid binding on every target. The per-target acceptance
 * fixtures (test/fixtures/security/reserved-binding-names) run the same names
 * on JavaScript, Ruby, Python and SQL.
 */
describe('Security - reserved target words are valid binding names (GHSA-pr53)', () => {
  const words = [
    'class', 'return', 'const', 'new', 'var', 'typeof', 'delete', 'this',
    'def', 'end', 'select', 'order', 'lambda', 'pass', 'module', 'elsif', 'async',
  ];

  for (const word of words) {
    it(`${word} as a let binding emits JavaScript that parses`, () => {
      const code = compileToJavaScript(parse(`let ${word} = 1 in ${word}`));
      assert.doesNotThrow(() => new Function(code), `emitted JavaScript does not parse: ${code}`);
    });

    it(`${word} as a lambda parameter emits JavaScript that parses`, () => {
      const code = compileToJavaScript(parse(`let f = fn(${word} ~> ${word} + 1) in f(1)`));
      assert.doesNotThrow(() => new Function(code), `emitted JavaScript does not parse: ${code}`);
    });
  }
});

/**
 * Security: a type name is a binding of the program, so it must not be looked
 * up in a plain object. `parserMap['constructor']` finds Object's constructor
 * function, which the emitters then treat as a built-in parser: JavaScript and
 * Ruby die with a native TypeError, Python writes JavaScript function text into
 * its output. The AST API can carry such a name; the parser never does.
 */
describe('Security - inherited property names are not type names (AST API)', () => {
  const inherited = ['constructor', 'toString', 'hasOwnProperty', 'valueOf', '__proto__'];
  const targets = [
    ['JavaScript', compileToJavaScript],
    ['Ruby', compileToRuby],
    ['Python', compileToPython],
  ] as const;

  for (const name of inherited) {
    // A type named `name`, referenced by another one: the referenced path is the
    // one that looks names up in a table.
    const ast = typeDef([
      { name, typeExpr: typeSchema([{ key: 'a', typeExpr: typeRef('String') }]) },
      { name: 'Holder', typeExpr: typeRef(name) },
    ], literal(1));

    for (const [target, emit] of targets) {
      it(`refuses the type name ${name} with an Elo error on ${target}`, () => {
        assert.throws(
          () => emit(ast as never),
          (err: unknown) => {
            assert.ok(err instanceof Error, 'expected an Error');
            assert.ok(!(err instanceof TypeError), `native TypeError, not an Elo error: ${(err as Error).message}`);
            assert.match((err as Error).message, /^Invalid AST at /, `not the AST refusal: ${(err as Error).message}`);
            return true;
          },
        );
      });
    }
  }

  it('still compiles an ordinary capitalised type name on every target', () => {
    const ast = typeDef([
      { name: 'Person', typeExpr: typeSchema([{ key: 'a', typeExpr: typeRef('String') }]) },
    ], literal(1));
    assert.doesNotThrow(() => compileToJavaScript(ast as never));
    assert.doesNotThrow(() => compileToRuby(ast as never));
    assert.doesNotThrow(() => compileToPython(ast as never));
  });
});

/**
 * Security: the same inherited-name lookup as #1, at the other name-keyed
 * tables. A plain object answers `constructor` with Object's constructor, so a
 * built-in type or format named by the program or by a host becomes that
 * function instead of an answer.
 */
describe('Security - inherited names in name-keyed tables', () => {
  it('a type named constructor is not a built-in type in the type-expression resolver', () => {
    const resolved = typeExprType({ kind: 'type_ref', name: 'constructor' } as never, () => undefined);
    assert.strictEqual(resolved, Types.any, `resolved to ${typeof resolved}, not Any`);
  });

  it('an unknown format named constructor is refused as an unknown format', () => {
    assert.throws(() => getFormat(defaultFormats, 'constructor'), /Unknown format 'constructor'/);
  });
});

/**
 * Security: sibling type definitions that share a name each scan every suffix
 * from 2 upward, so N of them cost about N²/2 checks. A 20,000-definition
 * program took about 12 s before the fix (report 03, quadratic on the same
 * name); the same count with distinct names takes well under a second.
 */
describe('Security - many sibling type definitions sharing one name stay linear', () => {
  const BUDGET_MS = 2000;
  const source = '[' + Array(20000).fill('let T = Int in 1').join(', ') + ']';

  it('compiles 20,000 same-name type definitions within the budget', () => {
    const ast = parse(source, { limits: LARGE });
    const started = Date.now();
    compileToJavaScript(ast, { limits: LARGE });
    const elapsed = Date.now() - started;
    assert.ok(elapsed < BUDGET_MS, `took ${elapsed}ms, budget ${BUDGET_MS}ms`);
  });
});

/**
 * Security: `join` collapses a union by comparing each member with every
 * member kept so far, so N distinct record members cost about N²/2 structural
 * comparisons. A 20,000-member union took about 10 s before the fix (report
 * 04). Deduplication by a canonical key is linear.
 */
describe('Security - a union of many distinct record members stays linear', () => {
  const BUDGET_MS = 2000;
  const members = Array.from({ length: 20000 }, (_, i) => `{a${i}: Int}`).join(' | ');

  it('compiles a 20,000-member union of distinct records within the budget', () => {
    const ast = parse(`let T = ${members} in 1`, { limits: LARGE });
    const started = Date.now();
    compileToJavaScript(ast, { limits: LARGE });
    const elapsed = Date.now() - started;
    assert.ok(elapsed < BUDGET_MS, `took ${elapsed}ms, budget ${BUDGET_MS}ms`);
  });
});

/**
 * Security: each type definition here refers to the previous one twice, so the
 * definitions form a shared graph of 2^n leaves. The checker walks it as a
 * tree and doubles its work per level: 22 levels took about 3 s, 23 about 5 s
 * (report 14). The walk must visit each shared type once.
 */
describe('Security - a shared type graph is walked once, not as a tree', () => {
  const BUDGET_MS = 2000;
  const levels = 23;
  const defs = ['T0 = {a: Int}'];
  for (let i = 1; i < levels; i++) defs.push(`T${i} = {a: T${i - 1}, b: T${i - 1}}`);
  const source = `let ${defs.join(', ')} in [T${levels - 1}(_), T${levels - 1}(_)]`;

  it(`compiles ${levels} definitions that share their predecessor within the budget`, () => {
    const started = Date.now();
    compileToJavaScript(parse(source), { limits: LARGE });
    const elapsed = Date.now() - started;
    assert.ok(elapsed < BUDGET_MS, `took ${elapsed}ms, budget ${BUDGET_MS}ms`);
  });
});

/**
 * Security: JavaScript `==` on records checked `key in r`, which also finds
 * inherited names, so an input with an own `__proto__` key compared equal to
 * `{}`. A host that checks an input against a record could be passed by an
 * input that never had the field (report 10, sub-issue 3). Keys must be own.
 */
describe('Security - record equality reads own keys only (JavaScript)', () => {
  const equal = (source: string, input: unknown): unknown =>
    compile<(input: unknown) => unknown>(source, { runtime: { DateTime, Duration, Interval } })(input);

  it('an input whose own __proto__ key is {} is not equal to {role: admin}', () => {
    const input = JSON.parse('{"__proto__": {}}');
    assert.strictEqual(equal(`_ == {role: 'admin'}`, input), false);
  });

  it('an input with role admin is equal to {role: admin}', () => {
    assert.strictEqual(equal(`_ == {role: 'admin'}`, { role: 'admin' }), true);
  });

  it('an empty input is not equal to {role: admin}', () => {
    assert.strictEqual(equal(`_ == {role: 'admin'}`, {}), false);
  });
});

/**
 * Security: a form that writes an operand twice doubles the emitted text at
 * each nesting level. Report 15 (chains of member reads), report 17 (replace,
 * six copies of its first operand) and report 21 (substring and slice, which
 * repeat an argument). The output must stay proportional to the source.
 */
describe('Security - an operand is written once, so nested calls stay linear in output', () => {
  const MAX_OUTPUT = 100000;
  // fn(fn(…fn(x, args)…, args): each level wraps the one inside it.
  const nested = (fn: string, depth: number, args: string) => {
    let src = "'abcdef'";
    for (let i = 0; i < depth; i++) src = `${fn}(${src}${args})`;
    return src;
  };

  it('a chain of 24 nested field reads compiles promptly (SQL)', () => {
    // Each level re-emitted the chain's root, so the work doubled per level
    // (report 15): 22 levels took over a second, 24 about five.
    const src = '{a: '.repeat(24) + '1' + '}.a'.repeat(24);
    const started = Date.now();
    compileToSQL(parse(src, { limits: LARGE }), { limits: LARGE });
    const elapsed = Date.now() - started;
    assert.ok(elapsed < 2000, `took ${elapsed}ms, budget 2000ms`);
  });

  it('a nested replace is written once per operand (SQL)', () => {
    const src = nested('replace', 10, ", 'a', 'b'");
    const sql = compileToSQL(parse(src, { limits: LARGE }), { limits: LARGE });
    assert.ok(sql.length < MAX_OUTPUT, `SQL is ${sql.length} characters for 10 nested replace calls`);
  });

  it('a nested slice is written once per operand (SQL)', () => {
    // Each level sits in an index, which the emitter writes twice.
    let src = "'abcdef'";
    for (let i = 0; i < 20; i++) src = `slice('abcdef', length(${src}), 4)`;
    const sql = compileToSQL(parse(src, { limits: LARGE }), { limits: LARGE });
    assert.ok(sql.length < MAX_OUTPUT, `SQL is ${sql.length} characters for 20 nested slice calls`);
  });

  it('a nested substring is written once per argument (Python)', () => {
    let src = "'abcdef'";
    for (let i = 0; i < 20; i++) src = `substring('abcdef', length(${src}), 4)`;
    const py = compileToPython(parse(src, { limits: LARGE }), { limits: LARGE });
    assert.ok(py.length < MAX_OUTPUT, `Python is ${py.length} characters for 20 nested substring calls`);
  });
});

/**
 * Security: the bindings that still wrote an operand twice after the first
 * "written once" fix (report 15, reopened). union() repeated both operands in
 * every target, typeOf() and sum()'s init repeated theirs in SQL, and
 * intersection() repeated them in SQL. Each doubled per nesting level.
 */
describe('Security - union, intersection, typeOf and sum write each operand once', () => {
  const MAX_OUTPUT = 100000;
  const nestedUnion = (depth: number) => {
    let src = '_.x';
    for (let i = 0; i < depth; i++) src = `union(${src}, _.x)`;
    return src;
  };

  it('a nested union stays linear on JavaScript', () => {
    const js = compileToJavaScript(parse(nestedUnion(12), { limits: LARGE }), { limits: LARGE });
    assert.ok(js.length < MAX_OUTPUT, `JavaScript is ${js.length} characters for 12 nested union calls`);
  });

  it('a nested union stays linear on Ruby', () => {
    const rb = compileToRuby(parse(nestedUnion(12), { limits: LARGE }), { limits: LARGE });
    assert.ok(rb.length < MAX_OUTPUT, `Ruby is ${rb.length} characters for 12 nested union calls`);
  });

  it('a nested union stays linear on Python', () => {
    const py = compileToPython(parse(nestedUnion(12), { limits: LARGE }), { limits: LARGE });
    assert.ok(py.length < MAX_OUTPUT, `Python is ${py.length} characters for 12 nested union calls`);
  });

  it('a nested union stays linear on SQL', () => {
    const sql = compileToSQL(parse(nestedUnion(12), { limits: LARGE }), { limits: LARGE });
    assert.ok(sql.length < MAX_OUTPUT, `SQL is ${sql.length} characters for 12 nested union calls`);
  });

  it('a nested intersection compiles within the budget on SQL', () => {
    let src = '_.x';
    for (let i = 0; i < 12; i++) src = `intersection(${src}, _.x)`;
    const started = Date.now();
    const sql = compileToSQL(parse(src, { limits: LARGE }), { limits: LARGE });
    assert.ok(Date.now() - started < 2000 && sql.length < MAX_OUTPUT, `SQL is ${sql.length} characters`);
  });

  it('a nested typeOf is written once per operand on SQL', () => {
    let src = '_.x';
    for (let i = 0; i < 10; i++) src = `typeOf(${src})`;
    const sql = compileToSQL(parse(src, { limits: LARGE }), { limits: LARGE });
    assert.ok(sql.length < MAX_OUTPUT, `SQL is ${sql.length} characters for 10 nested typeOf calls`);
  });

  it('a nested sum init is written once on SQL', () => {
    let src = '0';
    for (let i = 0; i < 10; i++) src = `sum([1], ${src})`;
    const sql = compileToSQL(parse(src, { limits: LARGE }), { limits: LARGE });
    assert.ok(sql.length < MAX_OUTPUT, `SQL is ${sql.length} characters for 10 nested sum calls`);
  });
});

/**
 * Security: a type reused at every level is described once, not once per path
 * (report 14, reopened). The conditional message walked the shared type as a tree,
 * doubling per level, and ended in a native RangeError.
 */
/**
 * Security: the emitted code has a size limit, and a refusal is an Elo error. Nested
 * calls that repeat an operand grow without bound (report 15), and a limit keeps
 * the compiler from building hundreds of megabytes of code for a short program.
 */
describe('Security - emitted code is limited in size, and the refusal is an Elo error', () => {
  // 400 lists of 97 nested typeOf calls: about 300 KB of source, which compiles to
  // more than the limit. (It was replace, which SQL now writes as one call.)
  const wideTypeOf = (chains: number, depth: number) => {
    const chain = (() => {
      let src = '_.x';
      for (let i = 0; i < depth; i++) src = `typeOf(${src})`;
      return src;
    })();
    return `[${Array.from({ length: chains }, () => chain).join(', ')}]`;
  };

  it('the limit is a million characters, unless the host says otherwise', () => {
    assert.strictEqual(MAX_OUTPUT_LENGTH, 1_000_000);
  });

  it('refuses code longer than the limit with an Elo error, not a RangeError', () => {
    const started = Date.now();
    assert.throws(
      () => compileToSQL(parse(wideTypeOf(400, 97), { limits: LARGE }), { limits: LARGE }),
      (e: Error) => !(e instanceof RangeError) && /longer than 10000000 characters/.test(e.message),
    );
    const elapsed = Date.now() - started;
    assert.ok(elapsed < 10000, `took ${elapsed}ms, budget 10000ms`);
  });

  it('compiles code under the limit as before', () => {
    const sql = compileToSQL(parse(wideTypeOf(50, 97), { limits: LARGE }), { limits: LARGE });
    assert.ok(sql.length < LARGE.maxOutputLength! && sql.length > 1_000_000, `SQL is ${sql.length} characters`);
  });
});

describe('Security - a reused object type is described in bounded time', () => {
  it('a conditional on a 24-level reused object fails as an Elo error, not a RangeError', () => {
    const levels = 24;
    const lets = ['v0 = {a: 1}'];
    for (let i = 1; i <= levels; i++) lets.push(`v${i} = {a: v${i - 1}, b: v${i - 1}}`);
    const src = `let ${lets.join(', ')} in if v${levels} then 1 else 2`;
    const started = Date.now();
    try {
      compileToJavaScript(parse(src));
    } catch (e) {
      assert.ok(!(e instanceof RangeError), `native RangeError: ${(e as Error).message}`);
    }
    const elapsed = Date.now() - started;
    assert.ok(elapsed < 2000, `took ${elapsed}ms, budget 2000ms`);
  });
});

describe('Security - field reads through the input row (SQL)', () => {
  // PostgreSQL reads `$1.col.f` as f($1.col) when col is text: a function call on
  // a column. The compiler must refuse it while the input is untyped, not emit it.
  it('refuses a field of an untyped input column', () => {
    assert.throws(() => compileToSQL(parse('_.title.ts_stat')), /cannot be compiled to SQL/);
  });

  it('reads a field of the input from its JSON form, never as $1.name', () => {
    // `$1.name` is name($1) to PostgreSQL when $1 is bound as a text: `_.ts_stat`
    // ran the input string as a query.
    for (const name of ['title', 'ts_stat', 'lo_create', 'length', 'pg_sleep']) {
      const sql = compileToSQL(parse(`_.${name} == 'a'`));
      assert.strictEqual(sql, `(to_jsonb($1) ->> '${name}') = 'a'`);
    }
  });

  it('writes no member of the input parameter, whatever the expression', () => {
    for (const source of ['_.a', 'upper(_.a)', '_.a + _.b', 'if _.a then _.b else _.c', '[_.a, {k: _.b}]', 'let x = _.a in x']) {
      assert.doesNotMatch(compileToSQL(parse(source)), /\$1\s*\.\s*["a-zA-Z_]/, source);
    }
  });

});
