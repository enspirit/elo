import { IRExpr } from '../../src/ir';
import { EmitContext, StdLib } from '../../src/stdlib';
import { parseSignatureKey } from '../../src/typedefs';
import { createSQLBinding } from '../../src/bindings/sql';
import { Sql, column, str, toText } from '../../src/compilers/sql-code';
import { createJavaScriptBinding } from '../../src/bindings/javascript';
import * as js from '../../src/compilers/js-code';
import { Js } from '../../src/compilers/js-code';
import { createRubyBinding } from '../../src/bindings/ruby';
import { createPythonBinding } from '../../src/bindings/python';
import * as py from '../../src/compilers/python-code';
import { Python } from '../../src/compilers/python-code';
import * as rb from '../../src/compilers/ruby-code';
import { Ruby } from '../../src/compilers/ruby-code';

/**
 * The SQL binding, for a test that reads every target's emission as text.
 *
 * SQL's emitters take and return `Sql`, which no string can become. A test
 * that probes a signature with stand-in operands gets them here: a variable
 * stands in as the column of its name, anything else as a string constant.
 */
export function sqlBindingAsText(): StdLib<string> {
  const sql = createSQLBinding();
  const standIn = (ir: IRExpr): Sql =>
    ir.type === 'variable' ? column(ir.name, 'stand-in') : str(`<${ir.type}>`);
  const ctx: EmitContext<Sql> = { emit: standIn, emitWithParens: standIn, requireHelper: () => {} };

  const text = new StdLib<string>();
  for (const key of sql.signatureKeys()) {
    const { name, argTypes } = parseSignatureKey(key);
    const impl = sql.lookup(name, argTypes);
    if (impl) text.register(name, argTypes, (args) => toText(impl(args, ctx)));
  }
  return text;
}

/** The JavaScript binding, read as text in the same way. */
export function jsBindingAsText(): StdLib<string> {
  const lib = createJavaScriptBinding();
  const standIn = (ir: IRExpr): Js =>
    ir.type === 'variable' ? js.name(ir.name, 'stand-in') : js.str(`<${ir.type}>`);

  const text = new StdLib<string>();
  for (const key of lib.signatureKeys()) {
    const { name, argTypes } = parseSignatureKey(key);
    const impl = lib.lookup(name, argTypes);
    if (!impl) continue;
    text.register(name, argTypes, (args, outer) => {
      const ctx: EmitContext<Js> = { emit: standIn, emitWithParens: standIn, requireHelper: outer.requireHelper };
      return js.toText(impl(args, ctx));
    });
  }
  return text;
}

/** The Ruby binding, read as text in the same way. */
export function rubyBindingAsText(): StdLib<string> {
  const lib = createRubyBinding();
  const standIn = (ir: IRExpr): Ruby =>
    ir.type === 'variable' ? rb.name(ir.name, 'stand-in') : rb.str(`<${ir.type}>`);

  const text = new StdLib<string>();
  for (const key of lib.signatureKeys()) {
    const { name, argTypes } = parseSignatureKey(key);
    const impl = lib.lookup(name, argTypes);
    if (!impl) continue;
    text.register(name, argTypes, (args, outer) => {
      const ctx: EmitContext<Ruby> = { emit: standIn, emitWithParens: standIn, requireHelper: outer.requireHelper };
      return rb.toText(impl(args, ctx));
    });
  }
  return text;
}

/** The Python binding, read as text in the same way. */
export function pythonBindingAsText(): StdLib<string> {
  const lib = createPythonBinding();
  const standIn = (ir: IRExpr): Python =>
    ir.type === 'variable' ? py.name(ir.name, 'stand-in') : py.str(`<${ir.type}>`);

  const text = new StdLib<string>();
  for (const key of lib.signatureKeys()) {
    const { name, argTypes } = parseSignatureKey(key);
    const impl = lib.lookup(name, argTypes);
    if (!impl) continue;
    text.register(name, argTypes, (args, outer) => {
      const ctx: EmitContext<Python> = { emit: standIn, emitWithParens: standIn, requireHelper: outer.requireHelper };
      return py.toText(impl(args, ctx));
    });
  }
  return text;
}
