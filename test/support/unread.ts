import { compileToJavaScript, compileToRuby, compileToPython, compileToSQL } from '../../src/index';
import type { Expr } from '../../src/ast';

/**
 * What an expression compiles to, without the reading of the answer: the call
 * that gives a host its dates in the timezone of the program, and the helpers
 * it brings. For the tests that are about the expression.
 */
export const unreadJavaScript = (ast: Expr): string => compileToJavaScript(ast, { calendarAnswer: true });

export const unreadRuby = (ast: Expr): string =>
  compileToRuby(ast).replace(/^Object\.new\.instance_eval \{ .*->\(_\) \{ k_result\((.*), "local"\) \} \}$/s, '->(_) { $1 }');

export const unreadPython = (ast: Expr): string =>
  compileToPython(ast).replace(/^\(lambda _: kResult\((.*), "local"\)\)$/s, '(lambda _: $1)');

export const unreadSQL = (ast: Expr): string =>
  compileToSQL(ast).replace(/^(.*) AT TIME ZONE current_setting\('TimeZone'\)$/s, (_, x: string) => x.replace(/^\((.*)\)$/s, '$1'));
