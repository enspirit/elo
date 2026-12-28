import { IRExpr } from '../../src/ir';
import { EmitContext, StdLib } from '../../src/stdlib';
import { parseSignatureKey } from '../../src/typedefs';
import { createSQLBinding } from '../../src/bindings/sql';
import { Sql, column, str, toText } from '../../src/compilers/sql-code';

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
