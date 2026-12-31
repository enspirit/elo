import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert';
import { parse } from '../../src/parser';
import { StdLib, FunctionEmitter } from '../../src/stdlib';
import { Code } from '../../src/compilers/code';
import { compileToJavaScript } from '../../src/compilers/javascript';
import { compileToRuby } from '../../src/compilers/ruby';
import { compileToPython } from '../../src/compilers/python';
import * as js from '../../src/compilers/js-code';
import * as rb from '../../src/compilers/ruby-code';
import * as py from '../../src/compilers/python-code';

/**
 * A native operation is never applied to a value whose kind is not known.
 *
 * The second family of reports, after text written as code: the target's own
 * operator, method or property accepts more than Elo's does. `*` repeats a
 * string on Ruby and Python, `<` counts a missing field as 0 on JavaScript,
 * `.length` answers for a library object. Each was fixed in the binding that
 * was reported, by calling a helper there.
 *
 * It is now refused where the code is written. The walk (`_emit.ts`) marks an
 * operand the compiler could not type and that `kArg` does not check; a
 * constructor that applies the target's semantics to an operand asks for it
 * with `proven`, which refuses a marked one. So a binding that forgets the
 * helper does not compile anything: it throws.
 */

const TARGETS = {
  javascript: {
    compile: compileToJavaScript,
    native: ((args, ctx) => js.op(ctx.emit(args[0]), '*', ctx.emit(args[1]))) as FunctionEmitter<never>,
  },
  ruby: {
    compile: compileToRuby,
    native: ((args, ctx) => rb.op(ctx.emit(args[0]), '*', ctx.emit(args[1]))) as FunctionEmitter<never>,
  },
  python: {
    compile: compileToPython,
    native: ((args, ctx) => py.op(ctx.emit(args[0]), '*', ctx.emit(args[1]))) as FunctionEmitter<never>,
  },
};

describe('A binding that applies a native operator to operands of unknown kind', () => {
  const lookup = StdLib.prototype.lookup;
  afterEach(() => {
    StdLib.prototype.lookup = lookup;
  });

  // `x * y` in a lambda: both operands are of unknown kind. This is the report
  // of the unbounded repeat (1.1.0, 1.2.4) and of the list repeat on Ruby (1.3.0).
  const dynamic = 'let f = fn( x, y ~> x * y ) in f(2, 3)';
  const typed = '2 * 3';

  for (const [name, target] of Object.entries(TARGETS)) {
    it(`${name}: compiles while the binding calls its helper`, () => {
      assert.match(target.compile(parse(dynamic)), /k_?[mM]ul\(/);
    });

    it(`${name}: is refused when the binding writes the operator instead`, () => {
      StdLib.prototype.lookup = function (this: StdLib<never>, fn, argTypes) {
        return fn === 'mul' ? target.native : lookup.call(this, fn, argTypes);
      } as typeof lookup;
      assert.throws(() => target.compile(parse(dynamic)), /\* on a value whose kind is not known/);
    });

    it(`${name}: the same operator on operands the compiler typed is written`, () => {
      StdLib.prototype.lookup = function (this: StdLib<never>, fn, argTypes) {
        return fn === 'mul' ? target.native : lookup.call(this, fn, argTypes);
      } as typeof lookup;
      assert.match(target.compile(parse(typed)), /2 \* 3/);
    });
  }
});

/**
 * Which operand of which constructor may be of unknown kind. Found by handing
 * every constructor a marked operand in every position; compared with the
 * lists below, which someone edits on purpose. A constructor added tomorrow
 * that reads an operand with `text` where it applies a native operation shows
 * up here as a new entry, and the failure is the review.
 */
type Constructors = Record<string, unknown>;
const sorted = (names: string[]): string[] => [...names].sort();

function acceptsUnknown(constructors: Constructors, fillers: (x: Code<string>) => unknown[]): string[] {
  const num = constructors.num as (n: number) => Code<string>;
  const toText = constructors.toText as (x: Code<string>) => string;
  const one = num(1);
  // A number no constructor writes of itself: seeing it in the output is how
  // we know the position was read.
  const probe = num(987654321);
  const marked = (constructors.unproven as (x: Code<string>) => Code<string>)(probe);
  const shapes: Array<(x: Code<string>) => unknown> = [x => x, x => [x], x => [['k', x]], x => [{ condition: x, message: 'm' }]];
  const accepted = new Set<string>();
  const others = fillers(one);
  for (const [name, fn] of Object.entries(constructors)) {
    if (typeof fn !== 'function' || ['toText', 'unproven', 'program'].includes(name) || /^[A-Z]/.test(name)) continue;
    const call = fn as (...a: unknown[]) => unknown;
    for (let position = 0; position < 4; position++) {
      for (const shape of shapes) {
        // Every way of filling the three other positions.
        for (let n = 0; n < others.length ** 3; n++) {
          const rest = [others[n % others.length], others[Math.floor(n / others.length) % others.length], others[Math.floor(n / others.length ** 2)]];
          const args = [...rest.slice(0, position), shape(probe), ...rest.slice(position)];
          let known: unknown;
          try {
            known = call(...args);
          } catch {
            continue;
          }
          if (!(known instanceof Code) || !toText(known).includes('987654321')) continue;
          args[position] = shape(marked);
          try {
            call(...args);
            accepted.add(`${name}/${position}`);
          } catch (e) {
            assert.match((e as Error).message, /kind is not known/);
          }
        }
      }
    }
  }
  return [...accepted].sort();
}

describe('Which operands of which constructors may be of unknown kind', () => {
  it('JavaScript', () => {
    const fillers = (x: Code<string>) => [x, 'kEq', 'toUpperCase', 'length', 'Math.abs', '===', '+', '-', 0, true, 'guard', []];
    assert.deepStrictEqual(acceptsUnknown(js, fillers), sorted([
      // containers, bindings, bodies and conditions: nothing is applied to the value
      'array/0', 'guardBlock/1', 'guardBlock/2', 'letBlock/0', 'letBlock/1', 'typedefBlock/0', 'typedefBlock/1',
      // asks whether its subject is a string before it matches
      'matchFields/2',
      'object/0',
      // a function's own check, an assertion's condition, a branch, a helper's argument
      'arrow/1', 'assertion/0', 'assertion/1', 'assertionOfFailure/0',
      'conditional/0', 'conditional/1', 'conditional/2', 'failure/0', 'fetcher/0', 'fetcher/1',
      'helperCall/1', 'helperCall/2', 'helperCall/3',
      // `!x` reads truthiness
      'not/0',
      // `===`, `!==`, `&&`, `||`, `??` only
      'op/0', 'op/2',
      'paren/0',
      // the function and the initial value of a reduce, not its list
      'reduceOf/1', 'reduceOf/2',
    ]));
  });

  it('Ruby', () => {
    const fillers = (x: Code<string>) => [x, 'k_eq', 'upcase', 'nil?', 'Date.parse', '&&', '+', 'guard', 'key', []];
    assert.deepStrictEqual(acceptsUnknown(rb, fillers), sorted([
      // containers, bindings, bodies and conditions: nothing is applied to the value
      'array/0', 'guardBlock/1', 'guardBlock/2', 'letBlock/0', 'letBlock/1', 'typedefBlock/0', 'typedefBlock/1',
      // asks whether its subject is a string before it matches
      'matchFields/2',
      'firstPresent/0', 'hash/0',
      'assertion/0', 'assertion/1', 'assertionOfFailure/0',
      'conditional/0', 'conditional/1', 'conditional/2',
      // checks what it is given itself
      'elementOfAny/0', 'elementOfAny/1',
      'failure/0', 'fetcher/0', 'fetcher/1',
      'helperCall/1', 'helperCall/2', 'helperCall/3',
      'lambda/1',
      // reads a field of a Hash, and nil of anything else
      'memberRead/0', 'memberRead/3',
      // `nil?` only
      'method/0', 'method/2', 'method/3',
      // the block, which goes through k_proc, and what is handed to it
      'methodWithBlock/2', 'methodWithBlock/3',
      'not/0',
      // `&&` and `||` only
      'op/0', 'op/2',
      'paren/0',
    ]));
  });

  it('Python', () => {
    const fillers = (x: Code<string>) => [x, 'kEq', 'upper', 'year', 'len', 'and', '+', 'guard', 'key', []];
    assert.deepStrictEqual(acceptsUnknown(py, fillers), sorted([
      // containers, bindings, bodies and conditions: nothing is applied to the value
      'array/0', 'guardBlock/1', 'guardBlock/2', 'letBlock/0', 'letBlock/1', 'typedefBlock/0', 'typedefBlock/1',
      // asks whether its subject is a string before it matches
      'matchFields/2',
      'dict/0', 'firstPresent/0',
      'conditional/0', 'conditional/1', 'conditional/2',
      'elementOfAny/0', 'elementOfAny/1',
      'fetcher/0', 'fetcher/1',
      'helperCall/1', 'helperCall/2', 'helperCall/3',
      // `is None` asks nothing of the value
      'isNone/0', 'isNotNone/0',
      'lambda/1',
      'not/0',
      // `and` and `or` only
      'op/0', 'op/2',
      'paren/0',
      'reduceOf/1', 'reduceOf/2',
      'thunk/0', 'tuple/0', 'tuple/1', 'tuple/2', 'tuple/3',
    ]));
  });

  it('a mark survives parentheses, and a helper call clears it', () => {
    const marked = js.unproven(js.num(1));
    assert.throws(() => js.op(js.paren(marked), '+', js.num(1)), /kind is not known/);
    assert.strictEqual(js.toText(js.op(js.helperCall('kArg', marked, js.kind('Int')), '+', js.num(1))), "kArg(1, 'Int') + 1");
    assert.strictEqual(js.toText(js.op(marked, '===', js.keyword('null'))), '1 === null');
  });
});
