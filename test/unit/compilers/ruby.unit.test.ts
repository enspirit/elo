import { describe, it } from 'node:test';
import assert from 'node:assert';
import { compileToRuby } from '../../../src/compilers/ruby';
import { resolveHelpers } from '../../../src/compilers/_emit';
import { RUBY_HELPERS } from '../../../src/runtime';
import { parse } from '../../../src/parser';
import { literal, stringLiteral, variable, binary, unary, letExpr, memberAccess } from '../../../src/ast';

/**
 * Helper to wrap code as a lambda taking _ as input
 */
function wrapRuby(code: string): string {
  return `->(_) { ${code} }`;
}

/** The same, with the helpers the expression calls and the ones those call. */
function wrapRubyWith(code: string, ...helpers: string[]): string {
  const definitions = resolveHelpers(new Set(helpers), RUBY_HELPERS)
    .map(name => RUBY_HELPERS[name].replace(/\n\s*/g, '; ').replace(/; end/, ' end'));
  return `Object.new.instance_eval { ${definitions.join('; ')}; ${wrapRuby(code)} }`;
}

describe('Ruby Compiler - Literals', () => {
  it('should compile numeric literals', () => {
    assert.strictEqual(compileToRuby(literal(42)), wrapRuby('42'));
    assert.strictEqual(compileToRuby(literal(3.14)), wrapRuby('3.14'));
    assert.strictEqual(compileToRuby(literal(0)), wrapRuby('0'));
  });

  it('should compile boolean literals', () => {
    assert.strictEqual(compileToRuby(literal(true)), wrapRuby('true'));
    assert.strictEqual(compileToRuby(literal(false)), wrapRuby('false'));
  });
});

describe('Ruby Compiler - String Literals', () => {
  it('should compile simple string', () => {
    assert.strictEqual(compileToRuby(stringLiteral('hello')), wrapRuby('"hello"'));
  });

  it('should compile string with spaces', () => {
    assert.strictEqual(compileToRuby(stringLiteral('hello world')), wrapRuby('"hello world"'));
  });

  it('should compile empty string', () => {
    assert.strictEqual(compileToRuby(stringLiteral('')), wrapRuby('""'));
  });

  it('should escape double quotes in output', () => {
    assert.strictEqual(compileToRuby(stringLiteral('say "hi"')), wrapRuby('"say \\"hi\\""'));
  });

  it('should escape backslashes in output', () => {
    assert.strictEqual(compileToRuby(stringLiteral('a\\b')), wrapRuby('"a\\\\b"'));
  });

  // Regression tests: prevent Ruby interpolation injection via unescaped `#`.
  // Ruby double-quoted strings interpolate `#{...}`, `#@ivar`, `#@@cvar`, `#$gvar`.
  // A string literal in Elo is data and must never trigger host-language evaluation.
  it('should escape `#{...}` so it is not interpolated by Ruby', () => {
    assert.strictEqual(
      compileToRuby(stringLiteral('#{1+1}')),
      wrapRuby('"\\#{1+1}"')
    );
  });

  it('should escape backtick interpolation combos (no shell execution)', () => {
    assert.strictEqual(
      compileToRuby(stringLiteral('#{`id`}')),
      wrapRuby('"\\#{`id`}"')
    );
  });

  it('should escape `#@ivar`, `#@@cvar`, `#$gvar` interpolation forms', () => {
    assert.strictEqual(compileToRuby(stringLiteral('#@x')), wrapRuby('"\\#@x"'));
    assert.strictEqual(compileToRuby(stringLiteral('#@@x')), wrapRuby('"\\#@@x"'));
    assert.strictEqual(compileToRuby(stringLiteral('#$x')), wrapRuby('"\\#$x"'));
  });

  it('should leave a bare `#` literal intact after escape', () => {
    // `\#` in a Ruby double-quoted string evaluates to a literal `#`.
    assert.strictEqual(compileToRuby(stringLiteral('a#b')), wrapRuby('"a\\#b"'));
  });
});

describe('Ruby Compiler - Subtype Constraint Label Escaping', () => {
  // The subtype-constraint branch embeds the (user-controllable) label into
  // Ruby double-quoted strings, in the check `p_subtype` is handed. Without
  // escaping, a label like '#{`id`}' would trigger interpolation and shell
  // execution when the constraint fails at runtime. These regression tests pin
  // the escape behavior.
  //
  // We inspect the check emitted inside the constraint parser, not the whole
  // program (which legitimately contains `#{...}` inside built-in runtime
  // helpers). A check is `["<message>", "<label>", ->(i) { … }]`, and *both*
  // strings carry the label, so both are checked.

  function extractConstraintErrorArg(out: string): string {
    // Find: p_subtype(<base>, [["<message>", "<label>", ->(…) { … }], …])
    const m = out.match(/p_subtype\([^[]*\[\["((?:[^"\\]|\\.)*)", ("(?:[^"\\]|\\.)*"|nil),/);
    assert.ok(m, `could not find constraint check in: ${out}`);
    return `${m![1]} ${m![2]}`;
  }

  it('should escape `#{...}` in a string-labeled constraint', () => {
    const ast = parse("let T = Int(i | '#{1+1}': i > 0) in T(-1)");
    const arg = extractConstraintErrorArg(compileToRuby(ast));
    assert.ok(!/(^|[^\\])#\{/.test(arg), `un-escaped \`#{'{'}\` in label arg: ${arg}`);
    assert.ok(arg.includes("\\#{1+1}"), `expected escaped form \\#{'{'}1+1} in: ${arg}`);
  });

  it('should escape backtick-shell-exec attempts in a labeled constraint', () => {
    const ast = parse("let T = Int(i | '#{`id`}': i > 0) in T(-1)");
    const arg = extractConstraintErrorArg(compileToRuby(ast));
    assert.ok(!/(^|[^\\])#\{/.test(arg), `un-escaped \`#{'{'}\` in label arg: ${arg}`);
  });

  it('should escape `#@`, `#@@`, `#$` interpolation forms in labels', () => {
    for (const label of ['#@x', '#@@x', '#$x']) {
      const ast = parse(`let T = Int(i | '${label}': i > 0) in T(-1)`);
      const arg = extractConstraintErrorArg(compileToRuby(ast));
      const pattern = new RegExp(`(^|[^\\\\])${label.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&')}`);
      assert.ok(!pattern.test(arg), `un-escaped ${label} in label arg: ${arg}`);
    }
  });
});

describe('Ruby Compiler - Variables', () => {
  it('should compile input variable _', () => {
    assert.strictEqual(compileToRuby(variable('_')), wrapRubyWith('k_result(_, "local")', 'k_result'));
  });

  it('should compile member access on _', () => {
    assert.strictEqual(compileToRuby(memberAccess(variable('_'), 'price')), wrapRubyWith('k_result((->(o) { o.is_a?(Hash) ? o[:price] : nil }).call(_), "local")', 'k_result'));
    assert.strictEqual(compileToRuby(memberAccess(variable('_'), 'user_name')), wrapRubyWith('k_result((->(o) { o.is_a?(Hash) ? o[:user_name] : nil }).call(_), "local")', 'k_result'));
  });
});

describe('Ruby Compiler - Arithmetic Operators', () => {
  it('should compile addition', () => {
    const ast = binary('+', literal(1), literal(2));
    assert.strictEqual(compileToRuby(ast), wrapRuby('1 + 2'));
  });

  it('should compile subtraction', () => {
    const ast = binary('-', literal(5), literal(3));
    assert.strictEqual(compileToRuby(ast), wrapRuby('5 - 3'));
  });

  it('should compile multiplication', () => {
    const ast = binary('*', literal(4), literal(3));
    assert.strictEqual(compileToRuby(ast), wrapRuby('4 * 3'));
  });

  // Ruby truncates Integer / Integer, where Elo's `/` is real division.
  it('should compile division through fdiv', () => {
    const ast = binary('/', literal(10), literal(2));
    assert.strictEqual(compileToRuby(ast), wrapRuby('10.fdiv(2)'));
  });

  it('should compile modulo', () => {
    const ast = binary('%', literal(10), literal(3));
    assert.strictEqual(compileToRuby(ast), wrapRuby('10 % 3'));
  });

  it('should compile power through k_pow, which never yields a Rational', () => {
    // `2 ** -1` is (1/2) in Ruby and 0.5 everywhere else, so the helper
    // converts a Rational result and leaves every other one alone.
    const ast = binary('^', literal(2), literal(3));
    assert.strictEqual(compileToRuby(ast), wrapRubyWith('k_pow(2, 3)', 'k_pow'));
  });
});

describe('Ruby Compiler - Comparison Operators', () => {
  it('should compile less than', () => {
    const ast = binary('<', memberAccess(variable('_'), 'x'), literal(10));
    assert.strictEqual(compileToRuby(ast), wrapRubyWith('k_lt((->(o) { o.is_a?(Hash) ? o[:x] : nil }).call(_), 10)', 'k_lt'));
  });

  it('should compile greater than', () => {
    const ast = binary('>', memberAccess(variable('_'), 'x'), literal(10));
    assert.strictEqual(compileToRuby(ast), wrapRubyWith('k_gt((->(o) { o.is_a?(Hash) ? o[:x] : nil }).call(_), 10)', 'k_gt'));
  });

  it('should compile less than or equal', () => {
    const ast = binary('<=', memberAccess(variable('_'), 'x'), literal(10));
    assert.strictEqual(compileToRuby(ast), wrapRubyWith('k_lte((->(o) { o.is_a?(Hash) ? o[:x] : nil }).call(_), 10)', 'k_lte'));
  });

  it('should compile greater than or equal', () => {
    const ast = binary('>=', memberAccess(variable('_'), 'x'), literal(10));
    assert.strictEqual(compileToRuby(ast), wrapRubyWith('k_gte((->(o) { o.is_a?(Hash) ? o[:x] : nil }).call(_), 10)', 'k_gte'));
  });

  it('should compile equality', () => {
    const ast = binary('==', memberAccess(variable('_'), 'x'), literal(10));
    assert.strictEqual(compileToRuby(ast), wrapRubyWith('k_eq((->(o) { o.is_a?(Hash) ? o[:x] : nil }).call(_), 10)', 'k_eq'));
  });

  it('should compile inequality', () => {
    const ast = binary('!=', memberAccess(variable('_'), 'x'), literal(10));
    assert.strictEqual(compileToRuby(ast), wrapRubyWith('!k_eq((->(o) { o.is_a?(Hash) ? o[:x] : nil }).call(_), 10)', 'k_eq'));
  });
});

describe('Ruby Compiler - Logical Operators', () => {
  it('should compile AND', () => {
    const ast = binary('&&', literal(true), literal(false));
    assert.strictEqual(compileToRuby(ast), wrapRuby('true && false'));
  });

  it('should compile OR', () => {
    const ast = binary('||', literal(true), literal(false));
    assert.strictEqual(compileToRuby(ast), wrapRuby('true || false'));
  });

  it('should compile NOT', () => {
    const ast = unary('!', memberAccess(variable('_'), 'active'));
    assert.ok(compileToRuby(ast).endsWith('k_result(!k_truthy((->(o) { o.is_a?(Hash) ? o[:active] : nil }).call(_)), "local") } }'));
  });
});

describe('Ruby Compiler - Unary Operators', () => {
  // Without a type the sign goes through k_neg / k_pos, which refuse a
  // non-number. The helper text is checked once below, not per test.
  it('should compile unary minus', () => {
    const ast = unary('-', literal(5));
    assert.match(compileToRuby(ast), / \{ k_neg\(5\) \} \}$/);
  });

  it('should compile unary plus', () => {
    const ast = unary('+', literal(5));
    assert.match(compileToRuby(ast), / \{ k_pos\(5\) \} \}$/);
  });

  it('should compile negated variable', () => {
    const ast = unary('-', memberAccess(variable('_'), 'x'));
    assert.match(compileToRuby(ast), /k_result\(k_neg\(\(->\(o\) \{ o\.is_a\?\(Hash\) \? o\[:x\] : nil \}\)\.call\(_\)\), "local"\) \} \}$/);
  });

  it('refuses a non-number in the dynamic sign helpers', () => {
    const code = compileToRuby(unary('-', literal(5)));
    assert.match(code, /def k_neg\(v\);.*p_raise\('schema', nil,/);
    assert.match(compileToRuby(unary('+', literal(5))), /def k_pos\(v\);.*p_raise\('schema', nil,/);
  });
});

describe('Ruby Compiler - Operator Precedence', () => {
  it('should handle multiplication before addition', () => {
    const ast = binary('+', literal(2), binary('*', literal(3), literal(4)));
    assert.strictEqual(compileToRuby(ast), wrapRubyWith('k_plus(2, 3 * 4)', 'k_plus'));
  });

  it('should add parentheses when needed for addition in multiplication', () => {
    const ast = binary('*', binary('+', literal(2), literal(3)), literal(4));
    assert.strictEqual(compileToRuby(ast), wrapRubyWith('k_times(2 + 3, 4)', 'k_times'));
  });

  it('should handle right-associative subtraction', () => {
    const ast = binary('-', literal(10), binary('-', literal(5), literal(2)));
    assert.strictEqual(compileToRuby(ast), wrapRubyWith('k_minus(10, 5 - 2)', 'k_minus'));
  });

  it('should handle right-associative division', () => {
    // By a number written in the program, division is fdiv: a value declared
    // Float can still be an Integer at runtime, and Ruby's `/` would then
    // truncate. By anything else it is k_div, which refuses zero.
    const ast = binary('/', literal(20), binary('/', literal(10), literal(2)));
    assert.ok(compileToRuby(ast).endsWith('k_div(20, 10.fdiv(2)) } }'));
  });

  it('should handle power precedence', () => {
    const ast = binary('+', binary('^', literal(2), literal(3)), literal(1));
    assert.strictEqual(compileToRuby(ast), wrapRubyWith('k_plus(k_pow(2, 3), 1)', 'k_pow', 'k_plus'));
  });
});

describe('Ruby Compiler - Complex Expressions', () => {
  it('should compile (_.a + _.b) * _.c', () => {
    const ast = binary(
      '*',
      binary('+', memberAccess(variable('_'), 'a'), memberAccess(variable('_'), 'b')),
      memberAccess(variable('_'), 'c')
    );
    assert.strictEqual(compileToRuby(ast), wrapRubyWith(`k_result(k_mul(k_add((->(o) { o.is_a?(Hash) ? o[:a] : nil }).call(_), (->(o) { o.is_a?(Hash) ? o[:b] : nil }).call(_)), (->(o) { o.is_a?(Hash) ? o[:c] : nil }).call(_)), "local")`, 'k_add', 'k_mul', 'k_result'));
  });

  it('should compile _.price * _.quantity - _.discount', () => {
    const ast = binary(
      '-',
      binary('*', memberAccess(variable('_'), 'price'), memberAccess(variable('_'), 'quantity')),
      memberAccess(variable('_'), 'discount')
    );
    // Subtraction on operands of unknown type dispatches: if both were dates
    // Ruby's `-` would give a Rational number of days rather than a duration.
    assert.strictEqual(
      compileToRuby(ast),
      wrapRubyWith(`k_result(k_sub(k_mul((->(o) { o.is_a?(Hash) ? o[:price] : nil }).call(_), (->(o) { o.is_a?(Hash) ? o[:quantity] : nil }).call(_)), (->(o) { o.is_a?(Hash) ? o[:discount] : nil }).call(_)), "local")`, 'k_mul', 'k_sub', 'k_result')
    );
  });

  it('should compile _.x > 0 && _.x < 100', () => {
    const ast = binary(
      '&&',
      binary('>', memberAccess(variable('_'), 'x'), literal(0)),
      binary('<', memberAccess(variable('_'), 'x'), literal(100))
    );
    assert.strictEqual(compileToRuby(ast), wrapRubyWith('k_gt((->(o) { o.is_a?(Hash) ? o[:x] : nil }).call(_), 0) && k_lt((->(o) { o.is_a?(Hash) ? o[:x] : nil }).call(_), 100)', 'k_gt', 'k_lt'));
  });

  it('should compile (_.x + 5) * (_.y - 3) / 2', () => {
    const ast = binary(
      '/',
      binary(
        '*',
        binary('+', memberAccess(variable('_'), 'x'), literal(5)),
        binary('-', memberAccess(variable('_'), 'y'), literal(3))
      ),
      literal(2)
    );
    assert.strictEqual(
      compileToRuby(ast),
      wrapRubyWith(`k_result(k_div(k_mul(k_add((->(o) { o.is_a?(Hash) ? o[:x] : nil }).call(_), 5), k_sub((->(o) { o.is_a?(Hash) ? o[:y] : nil }).call(_), 3)), 2), "local")`, 'k_add', 'k_div', 'k_mul', 'k_sub', 'k_result')
    );
  });

  it('should compile complex boolean with parentheses', () => {
    const ast = binary(
      '||',
      binary(
        '&&',
        binary('>', memberAccess(variable('_'), 'price'), literal(100)),
        binary('>=', memberAccess(variable('_'), 'discount'), literal(10))
      ),
      binary('==', memberAccess(variable('_'), 'vip'), literal(true))
    );
    assert.strictEqual(compileToRuby(ast), wrapRubyWith('k_gt((->(o) { o.is_a?(Hash) ? o[:price] : nil }).call(_), 100) && k_gte((->(o) { o.is_a?(Hash) ? o[:discount] : nil }).call(_), 10) || k_eq((->(o) { o.is_a?(Hash) ? o[:vip] : nil }).call(_), true)', 'k_gt', 'k_gte', 'k_eq'));
  });

  it('should compile mixed arithmetic and boolean', () => {
    const ast = binary(
      '>',
      binary('*', memberAccess(variable('_'), 'total'), literal(1.1)),
      literal(1000)
    );
    assert.strictEqual(compileToRuby(ast), wrapRubyWith(`k_gt(k_mul((->(o) { o.is_a?(Hash) ? o[:total] : nil }).call(_), 1.1), 1000)`, 'k_mul', 'k_gt'));
  });
});

describe('Ruby Compiler - Edge Cases', () => {
  it('should handle deeply nested expressions', () => {
    const ast = binary(
      '+',
      binary(
        '*',
        binary('+', literal(1), literal(2)),
        literal(3)
      ),
      literal(4)
    );
    assert.strictEqual(compileToRuby(ast), wrapRubyWith('k_plus(k_times(1 + 2, 3), 4)', 'k_times', 'k_plus'));
  });

  it('should handle multiple unary operators', () => {
    const ast = unary('-', unary('-', literal(5)));
    assert.match(compileToRuby(ast), / \{ k_neg\(k_neg\(5\)\) \} \}$/);
  });

  it('should handle unary with binary', () => {
    const ast = binary('+', unary('-', memberAccess(variable('_'), 'x')), literal(10));
    assert.match(compileToRuby(ast), /k_result\(k_add\(k_neg\(\(->\(o\) \{ o\.is_a\?\(Hash\) \? o\[:x\] : nil \}\)\.call\(_\)\), 10\), "local"\) \} \}$/);
  });
});

describe('Ruby Compiler - Let Expressions', () => {
  it('should compile simple let expression', () => {
    const ast = letExpr([{ name: 'x', value: literal(1) }], variable('x'));
    assert.strictEqual(compileToRuby(ast), wrapRuby('(v_x = 1; v_x)'));
  });

  it('should compile let with multiple bindings as one flat sequence', () => {
    const ast = letExpr(
      [{ name: 'x', value: literal(1) }, { name: 'y', value: literal(2) }],
      binary('+', variable('x'), variable('y'))
    );
    assert.strictEqual(compileToRuby(ast), wrapRubyWith('(v_x = 1; v_y = 2; k_plus(v_x, v_y))', 'k_plus'));
  });

  it('should compile nested let expressions', () => {
    const ast = letExpr(
      [{ name: 'x', value: literal(1) }],
      letExpr([{ name: 'y', value: literal(2) }], binary('+', variable('x'), variable('y')))
    );
    assert.strictEqual(
      compileToRuby(ast),
      wrapRubyWith('(v_x = 1; v_y = 2; k_plus(v_x, v_y))', 'k_plus')
    );
  });

  it('should compile let with complex binding value', () => {
    const ast = letExpr(
      [{ name: 'x', value: binary('+', literal(1), literal(2)) }],
      binary('*', variable('x'), literal(3))
    );
    assert.strictEqual(compileToRuby(ast), wrapRubyWith('(v_x = 1 + 2; k_times(v_x, 3))', 'k_times'));
  });
});
