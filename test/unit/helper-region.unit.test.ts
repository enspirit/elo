import { describe, it } from 'node:test';
import assert from 'node:assert';
import * as ts from 'typescript';
import { JS_HELPERS } from '../../src/runtime';
import { isStaticallyNumericIndex } from '../support/emitted-js-grammar';

/**
 * The trusted base, enumerated.
 *
 * All three emitted-grammar gates exempt the prelude helpers, because helpers
 * are *where* a guarded bracket read and an `Object.defineProperty` write are
 * supposed to live — they cannot obey the rule the rest of the emission does.
 *
 * That exemption is the harness's largest blind spot. Of the thirty security
 * issues fixed since 1.0, **six were inside a helper**, so no grammar gate
 * could have seen any of them:
 *
 *  - the `fetch()` non-string-key coercion (1.2.0) and the prototype-chain
 *    bypass (1.1.0), both in `kFetch`;
 *  - the `patch()` denylist (1.1.0), in `kPatch`;
 *  - the `fetch()` datapath-segment denylist (1.0.1);
 *  - own-property reads, in `kMember` (1.2.1);
 *  - `__proto__` in `kDeepMerge` (1.2.4);
 *  - and `pSchema`, found by auditing this region by hand (1.2.4).
 *
 * The audit that found the last one was one query — list every computed access
 * in `JS_HELPERS` — and it should not depend on anyone remembering to repeat
 * it. This is that query, with the answer pinned.
 *
 * Every helper that reads or writes a **computed** member must be classified,
 * and the claim checked. A new helper that starts indexing by a runtime key
 * fails until somebody says why that is safe. `__proto__` is the name that
 * matters: reading `o['__proto__']` yields the prototype unless the object has
 * an own data property of that name, and writing it runs the setter.
 *
 * ## Why JavaScript only
 *
 * This class does not exist on the other targets. A Ruby `Hash#[]` and a
 * Python `dict[k]` are plain key reads with no prototype chain behind them, so
 * there is no meta-property for a computed key to reach. Python's analogous
 * risk is the dunder *attribute*, which `gate-python.py` covers with a closed
 * list of 34. SQL has no object model at all.
 */

/**
 * The kernel: the only helpers that may read or write a member by a key that
 * is not a number written in their source. Each does one thing, and the claim
 * is checked against its source.
 *
 * Until task 0267 this was a table of fourteen helpers, each classified with
 * the reason its own access was safe, and four of them carried a private copy
 * of the same `defineProperty` write. A reason is something a reviewer reads;
 * the six issues above were all a helper whose reason was wrong. Now every
 * other helper has no access to give a reason for: it calls these.
 */
const KERNEL: Record<string, { why: string; evidence: RegExp }> = {
  kAttributes: {
    why: "The ready-made dig of a host that trusts its programs (dig: 'attributes'): the one read off the prototype chain, never a function nor the prototype. Emitted on that option only.",
    evidence: /^function kAttributes\(o, k\) \{\s*if \(k === '__proto__'\) return null;\s*const x = o\[k\];\s*return typeof x === 'function' \? null : x;\s*\}$/,
  },
  kOwn: {
    why: 'The keyed read: an own property, or null. No name reaches the prototype. kMember asks first that it is a record.',
    evidence: /^function kOwn\(o, k\) \{ return Object\.prototype\.hasOwnProperty\.call\(o, k\) \? o\[k\] : null; \}$/,
  },
  pSet: {
    why: 'The keyed write: `__proto__` is stored as data by defineProperty, anything else by assignment.',
    evidence: /if \(k === '__proto__'\) \{ Object\.defineProperty\(o, k,/,
  },
  kAt: {
    why: 'The indexed read: an element of a real array at an integer in range, or null.',
    evidence: /if \(!Array\.isArray\(a\)\) return null;\s*if \(typeof i !== 'number' \|\| !Number\.isInteger\(i\) \|\| i < 0 \|\| i >= a\.length\) return null;/,
  },
  kFlagged: {
    why: 'Reads a luxon flag by a name its three callers write in their source (checked below).',
    evidence: /^function kFlagged\(v, flag\) \{ return v !== null && typeof v === 'object' && v\[flag\] === true; \}$/,
  },
  kInherits: {
    why: 'Answers whether a method is inherited, by a name its callers write in their source (checked below).',
    evidence: /^function kInherits\(v, method\) \{ return typeof v\[method\] === 'function' && !Object\.prototype\.hasOwnProperty\.call\(v, method\); \}$/,
  },
};

interface Access2 {
  reads: ts.ElementAccessExpression[];
  writes: ts.ElementAccessExpression[];
}

/** Every computed member access in one helper, split by read and write. */
function computedAccess(source: string): Access2 {
  const sf = ts.createSourceFile('helper.js', source, ts.ScriptTarget.ES2020, true, ts.ScriptKind.JS);
  const reads: ts.ElementAccessExpression[] = [];
  const writes: ts.ElementAccessExpression[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isElementAccessExpression(node)) {
      const isWrite = ts.isBinaryExpression(node.parent)
        && node.parent.operatorToken.kind === ts.SyntaxKind.EqualsToken
        && node.parent.left === node;
      (isWrite ? writes : reads).push(node);
    }
    node.forEachChild(visit);
  };
  visit(sf);
  return { reads, writes };
}

const WITH_ACCESS = Object.entries(JS_HELPERS)
  .map(([name, source]) => ({ name, source, ...computedAccess(source) }))
  .filter(h => h.reads.length > 0 || h.writes.length > 0);

describe('The exempt helper region is enumerated, not unexamined', () => {
  it('a helper that trusts its caller for the key is only called with a literal one', () => {
    for (const [name, source] of Object.entries(JS_HELPERS)) {
      for (const call of source.matchAll(/\bk(?:Flagged|Inherits)\([^)]*\)/g)) {
        if (source.startsWith(`function ${call[0]}`)) continue;
        assert.match(call[0], /^k\w+\(v, '[A-Za-z]+'\)$/, `${name} calls ${call[0]}`);
      }
    }
  });

  it('finds the helpers', () => {
    assert.ok(Object.keys(JS_HELPERS).length > 40);
    assert.ok(WITH_ACCESS.length > 5);
  });

  it('the kernel is what it says', () => {
    for (const [name, { evidence }] of Object.entries(KERNEL)) {
      assert.match(JS_HELPERS[name], evidence, `${name} no longer reads as the kernel helper it is listed as`);
    }
  });

  it('outside the kernel, no helper reads or writes by a runtime key', () => {
    const offenders: string[] = [];
    for (const helper of WITH_ACCESS) {
      if (helper.name in KERNEL) continue;
      for (const node of [...helper.reads, ...helper.writes]) {
        const index = node.argumentExpression;
        if (isStaticallyNumericIndex(index) || isLoopCounter(index, helper.source)) continue;
        offenders.push(`${helper.name}: ${node.getText()}`);
      }
    }
    assert.deepStrictEqual(
      offenders, [],
      'A helper indexes by a key that is not a number written in its source. Read a field with '
      + 'kMember, write one with pSet, read an element with kAt: they are the only places where '
      + "what stops the key being '__proto__' has to be right.\n\n" + offenders.map(o => `  ${o}`).join('\n')
    );
  });

  it('reaches these globals and no other', () => {
    // No Function, eval, process, globalThis, require or Reflect: a helper is
    // where a value somebody else chose meets the host. The Ruby and Python
    // helpers have the same list in test/acceptance/gate-helpers.{rb,py}.
    // Date is reached by kHost alone, for the one method that tells a Date of
    // the host from data: Date.prototype.getTime.
    const GLOBALS = [
      'Array', 'Date', 'DateTime', 'Duration', 'Error', 'Interval', 'JSON', 'Map', 'Math', 'Number', 'Object',
      'String', 'parseFloat', 'parseInt', 'undefined',
    ];
    const reached = (source: string): string[] => {
      const bound = new Set<string>(Object.keys(JS_HELPERS));
      const read = new Set<string>();
      const visit = (node: ts.Node): void => {
        const parent = node.parent;
        if (ts.isIdentifier(node)) {
          const declares = (ts.isParameter(parent) || ts.isVariableDeclaration(parent) || ts.isFunctionDeclaration(parent)
            || ts.isBindingElement(parent)) && parent.name === node;
          const names = (ts.isPropertyAccessExpression(parent) || ts.isPropertyAssignment(parent)) && parent.name === node;
          if (declares) bound.add(node.text);
          else if (!names) read.add(node.text);
          if (names && node.text === 'constructor') read.add('.constructor');
        }
        ts.forEachChild(node, visit);
      };
      visit(ts.createSourceFile('h.js', source, ts.ScriptTarget.Latest, true));
      return [...read].filter(name => !bound.has(name) && !GLOBALS.includes(name)).sort();
    };
    assert.deepStrictEqual(reached('function k(x) { return new Function(x)(); }'), ['Function']);
    assert.deepStrictEqual(reached('function k(x) { return x.constructor(process); }'), ['.constructor', 'process']);
    for (const [name, source] of Object.entries(JS_HELPERS)) {
      assert.deepStrictEqual(reached(source), [], `${name} reaches a global that is not listed`);
    }
  });

  it('outside the kernel, no helper writes a property with defineProperty either', () => {
    const own = Object.entries(JS_HELPERS)
      .filter(([name, source]) => !(name in KERNEL) && /Object\.defineProperty/.test(source))
      .map(([name]) => name);
    assert.deepStrictEqual(own, [], 'pSet is the one keyed write');
  });
});

/**
 * Whether an index is a counter declared by a `for (let i = …; …)` in the same
 * helper. The grammar gate's predicate cannot see this, because outside a
 * helper the emitted code has no loops at all.
 */
function isLoopCounter(node: ts.Node, source: string): boolean {
  if (!ts.isIdentifier(node)) return false;
  return new RegExp(`for\\s*\\(\\s*(?:let|var|const)\\s+${node.text}\\s*=`).test(source);
}
