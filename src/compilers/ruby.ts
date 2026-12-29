import { Expr } from '../ast';
import { IRExpr, IRCall, usesInput } from '../ir';
import { transform } from '../transform';
import { TypeAnnotations } from '../types';
import { EmitContext } from '../stdlib';
import { createRubyBinding, isNativeBinaryOp, RUBY_OP_MAP } from '../bindings/ruby';
import { RUBY_HELPERS } from '../runtime';
import { constraintMessage, Emitter, emit, resolveHelpers } from './_emit';
import * as rb from './ruby-code';
import { Ruby } from './ruby-code';
import { ownEntry } from '../lookup';

/**
 * Ruby compilation options
 */
export interface RubyCompileOptions {
  /** If true, always wrap output as a lambda (even if _ is not used) */
  asFunction?: boolean;
  /** If true, immediately execute the lambda with nil as input */
  execute?: boolean;
  /** If true, strip guard/check assertions from output */
  stripGuards?: boolean;
  /**
   * Types the checker found for the AST, from `typecheckWithAnnotations`.
   *
   * With it, a declared field or coerced value gets a typed implementation
   * instead of a runtime dispatcher. Without it the emission is exactly what
   * it always was, which is why the compile path never calls the checker
   * itself.
   */
  types?: TypeAnnotations;
  /** Dispatch every call as though no operand type were known. */
  forceDynamic?: boolean;
}

/**
 * Result of Ruby compilation
 */
export interface RubyCompileResult {
  /** The generated Ruby code */
  code: string;
  /** Whether the code uses the input variable _ */
  usesInput: boolean;
}

/**
 * Ruby operator precedence (higher = binds tighter)
 */
const RUBY_PRECEDENCE: Record<string, number> = {
  '||': 0,
  '&&': 1,
  '==': 2, '!=': 2,
  '<': 3, '>': 3, '<=': 3, '>=': 3,
  '+': 4, '-': 4,
  '*': 5, '/': 5, '%': 5,
  '**': 6,
};

/**
 * Check if an IR expression needs parentheses when used as child of a binary op
 */
function needsParens(child: IRExpr, parentOp: string, side: 'left' | 'right'): boolean {
  if (!isNativeBinaryOp(child)) return false;

  const call = child as IRCall;
  const childOp = RUBY_OP_MAP[call.fn];
  if (!childOp) return false;

  const parentPrec = RUBY_PRECEDENCE[parentOp] || 0;
  const childPrec = RUBY_PRECEDENCE[childOp] || 0;

  if (childPrec < parentPrec) return true;
  if (childPrec === parentPrec && side === 'right' && (parentOp === '-' || parentOp === '/')) {
    return true;
  }
  // Non-associative operators in Ruby need parens when chained
  const nonAssociative = ['==', '!=', '<', '>', '<=', '>='];
  if (childPrec === parentPrec && nonAssociative.includes(parentOp) && nonAssociative.includes(childOp)) {
    return true;
  }

  return false;
}

// Create the Ruby standard library binding
const rubyLib = createRubyBinding();

/**
 * Compiles Elo expressions to Ruby code
 *
 * This compiler works in two phases:
 * 1. Transform AST to typed IR
 * 2. Emit Ruby from IR (tracking required helpers)
 * 3. Wrap with helper definitions if needed
 *
 * If the expression uses `_` (input variable), the output is a lambda
 * that takes `_` as a parameter.
 */
export function compileToRuby(expr: Expr, options?: RubyCompileOptions): string {
  const result = compileToRubyWithMeta(expr, options);
  return result.code;
}

/**
 * Compiles Elo expressions to Ruby with metadata about input usage.
 * Use this when you need to know if the expression uses input.
 *
 * Every Elo program compiles to a lambda taking _ as input parameter.
 * The usesInput field indicates whether _ is actually referenced.
 */
export function compileToRubyWithMeta(expr: Expr, options?: RubyCompileOptions): RubyCompileResult {
  const ir = transform(expr, new Map(), new Set(), { types: options?.types, forceDynamic: options?.forceDynamic });
  const actuallyUsesInput = usesInput(ir);
  const requiredHelpers = new Set<string>();
  const code = emit(ir, rubyEmitter, { stripGuards: options?.stripGuards || false, memo: new Map() }, requiredHelpers);

  const text = rb.program(resolveHelpers(requiredHelpers, RUBY_HELPERS), code, options?.execute === true);
  return { code: text, usesInput: actuallyUsesInput };
}

/**
 * Escape a raw string for embedding inside a Ruby double-quoted string literal.
 * In particular, `#` must be escaped so that `#{...}`, `#@ivar`, `#@@cvar` and
 * `#$gvar` cannot trigger Ruby string interpolation — otherwise attacker-controlled
 * text (string literals, constraint labels, etc.) becomes executable code.
 */
const rubyEmitter: Emitter<Ruby> = {
  lib: rubyLib,
  operandHelper: 'k_arg',
  truthHelper: 'k_truthy',
  claimHelpers: { datetime: 'k_held_datetime' },
  needsParens,
  code: {
    length: code => code.length,
    number: rb.num,
    paren: rb.paren,
    unproven: rb.unproven,
    checked: (helper, code, kinds) => rb.helperCall(helper, code, ...kinds.map(rb.kind)),
  },

  boolLiteral: (value) => rb.keyword(value ? 'true' : 'false'),
  nullLiteral: rb.keyword('nil'),
  stringLiteral: (value) => rb.str(value),
  // escapeRubyDQ, not JSON.stringify: a double-quoted Ruby string interpolates
  // `#{...}`, `#@ivar` and `#$global`, and JSON.stringify does not escape `#`.
  // A value reaching here through the AST API would otherwise execute code.
  dateLiteral: (value) => rb.globalCall('Date.parse', rb.str(value)),
  datetimeLiteral: (value) => rb.globalCall('DateTime.parse', rb.str(value)),
  durationLiteral: (value) => rb.globalCall('ActiveSupport::Duration.parse', rb.str(value)),

  objectLiteral: (properties) =>
    rb.hash(properties.map(p => [p.key, p.value] as const), 'object_literal key'),

  arrayLiteral: (elements) => rb.array(elements),

  variable: (name) => rb.name(name, 'variable name'),

  memberAccess: (object, property, ir) => {
    const objectExpr = ir.object.type === 'call' && isNativeBinaryOp(ir.object) ? rb.paren(object) : object;
    // Only a Hash has fields. Anything else (nil, a number, an array) reads as
    // null, as it does on JavaScript, rather than raising NoMethodError.
    return rb.memberRead(objectExpr, property, 'member_access property');
  },

  letExpr: (bindings, body) => rb.letBlock(bindings.map(b => [b.name, b.value] as const), body),

  ifExpr: (condition, then, otherwise) => rb.conditional(condition, then, otherwise),

  lambda: (params, body) => rb.lambda(params, body, 'lambda parameter'),

  applyHelper: 'k_apply',
  apply: (fn, args) => rb.helperCall('k_apply', fn, ...args),

  // A lambda with an early return per branch: Ruby has no nil-coalescing
  // operator, and `||` would also take a `false` for a missing value.
  alternative: (alternatives) => rb.firstPresent(alternatives.map(({ code }) => code)),

  datapath: (segments) => rb.pathArray(segments),

  typedef: (definitions, body, ctx) => {
    ctx.requireHelper('p_unwrap');
    return rb.typedefBlock(definitions.map(d => [d.name, d.parser] as const), body);
  },

  typeParser: emitTypeExprParser,

  guard: (constraints, body, guardType, ctx) => {
    // The error says which kind of assertion it was and what it was called,
    // so a host does not have to read that back out of the message.
    ctx.requireHelper('p_raise');
    return rb.guardBlock(guardType, constraints, body);
  },

  unsupported: {},
};

/**
 * Emit a parser lambda for a type expression in Ruby
 */
function emitTypeExprParser(
  typeExpr: import('../ir').IRTypeExpr,
  ctx: EmitContext<Ruby>
): Ruby {
  switch (typeExpr.kind) {
    case 'type_ref': {
      // Map type name to parser helper
      const parserMap: Record<string, string> = {
        'Any': 'p_any',
        'Null': 'p_null',
        'String': 'p_string',
        'Int': 'p_int',
        'Float': 'p_float',
        'Bool': 'p_bool',
        'Boolean': 'p_bool',
        'Date': 'p_date',
        'Datetime': 'p_datetime',
        'Duration': 'p_duration',
        'Data': 'p_data',
      };
      const parserName = ownEntry(parserMap, typeExpr.name);
      if (parserName) {
        ctx.requireHelper(parserName);
        return rb.helper(parserName);
      }
      // Check if it's a user-defined type (uppercase identifier not in built-ins)
      // User-defined types are referenced as _p_TypeName
      const firstChar = typeExpr.name.charAt(0);
      if (firstChar === firstChar.toUpperCase() && firstChar !== firstChar.toLowerCase()) {
        return rb.parserName(typeExpr.name, 'type reference');
      }
      throw new Error(`Unknown type in type definition: ${typeExpr.name}`);
    }

    case 'type_schema': {
      ctx.requireHelper('p_schema');
      const props = typeExpr.properties.map(prop => {
        const propParser = emitTypeExprParser(prop.typeExpr, ctx);
        const key = rb.symbol(prop.key, 'type_schema property key');
        return rb.array([key, propParser, rb.keyword(prop.optional ? 'true' : 'false')]);
      });

      let extrasMode: Ruby;
      let extrasParser = rb.keyword('nil');
      if (typeExpr.extras === undefined || typeExpr.extras === 'closed') {
        extrasMode = rb.word('closed');
      } else if (typeExpr.extras === 'ignored') {
        extrasMode = rb.word('ignored');
      } else {
        extrasMode = rb.word('typed');
        extrasParser = emitTypeExprParser(typeExpr.extras, ctx);
      }

      return rb.helperCall('p_schema', rb.array(props), extrasMode, extrasParser);
    }

    case 'subtype_constraint': {
      ctx.requireHelper('p_subtype');
      const baseParser = emitTypeExprParser(typeExpr.baseType, ctx);

      // A constraint is its own kind of failure, and carries the label it was
      // written under. The message is escaped for a double-quoted Ruby string:
      // a user-written label must not trigger `#{...}` interpolation.
      const checks = typeExpr.constraints.map(c => {
        const conditionCode = ctx.emitCondition!(c.condition);
        const label = c.label;
        const errorMsg = constraintMessage('constraint', label);
        const labelCode = label ? rb.str(label) : rb.keyword('nil');
        const check = rb.lambda([typeExpr.variable], conditionCode, 'subtype_constraint variable');
        return rb.array([rb.str(errorMsg), labelCode, check]);
      });

      return rb.helperCall('p_subtype', baseParser, rb.array(checks));
    }

    case 'array_type': {
      ctx.requireHelper('p_array');
      return rb.helperCall('p_array', emitTypeExprParser(typeExpr.elementType, ctx));
    }

    case 'union_type': {
      ctx.requireHelper('p_union');
      const parsers = typeExpr.types.map(t => emitTypeExprParser(t, ctx));
      return rb.helperCall('p_union', rb.array(parsers));
    }
  }
}
