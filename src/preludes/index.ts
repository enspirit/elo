/**
 * Prelude content for all target languages.
 * This is the single source of truth for preludes used by both CLI and web.
 *
 * Note: JavaScript prelude only contains library requires.
 * Runtime helpers (kAdd, kSub, etc.) are now embedded directly in the
 * compiled output as needed, wrapped in an IIFE.
 *
 * Note: the JavaScript, Ruby and Python preludes are *prepended* to the
 * compiled expression; SQL's has to be *installed in the database once*,
 * because a pure SQL expression cannot define a function. See
 * `isPreludePrependable`.
 */

export type Target = 'javascript' | 'ruby' | 'sql' | 'python';

const javascriptPrelude = `const { DateTime, Duration, Interval } = require('luxon');`;

const rubyPrelude = `require 'date'
require 'active_support/all'`;

import { sqlPreludeFor } from './sql';
import { helpersFor } from '../runtime';
import { Limits, limitsOf } from '../limits';

/** The Python prelude: the imports, then every helper function. */
function pythonPrelude(limits: Limits): string {
  const helpers = Object.entries(helpersFor(limits).python);
  const imports = helpers.filter(([name]) => name.startsWith('_import_')).map(([, code]) => code).join('\n');
  const functions = helpers.filter(([name]) => !name.startsWith('_import_')).map(([, code]) => code).join('\n');
  return imports + '\n' + functions;
}

/**
 * Get the prelude content for a given target language.
 *
 * `limits` are the limits of the compile, of which a prelude carries two:
 * `maxStringLength` and `maxSearchCost` are written into the helpers of the
 * Python and SQL preludes. JavaScript and Ruby embed their helpers in the
 * compiled code, so their preludes are the same whatever the limits.
 */
export function getPrelude(target: Target, options: { limits?: Partial<Limits> } = {}): string {
  const limits = limitsOf(options.limits);
  switch (target) {
    case 'javascript': return javascriptPrelude;
    case 'ruby': return rubyPrelude;
    case 'sql': return sqlPreludeFor(limits);
    case 'python': return pythonPrelude(limits);
    default: throw new Error(`Unknown target: ${String(target)}`);
  }
}

/**
 * True when the prelude may be prepended to a compiled expression.
 *
 * False for SQL only: its prelude is a set of `CREATE OR REPLACE FUNCTION`
 * statements, which a pure SQL expression has nowhere to put. A host installs
 * it in the database once instead — `eloc --prelude-only -t sql | psql`.
 */
export function isPreludePrependable(target: Target): boolean {
  return target !== 'sql';
}
