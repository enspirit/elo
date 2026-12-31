// Smoke test for the browser sandbox. Run: node contrib/sandboxes/browser/smoke-test.mjs
// Node has no Web Worker: the few lines below stand for one, over worker_threads,
// so that what run-elo.js writes for the worker is run as it is written. Like the
// other sandboxes, hand-written compiled-shape strings keep it apart from the build.
import assert from 'node:assert';
import { Worker as Thread } from 'node:worker_threads';

const sources = new Map();
globalThis.Blob = class { constructor(parts) { this.text = parts.join(''); } };
URL.createObjectURL = (blob) => { const url = `blob:${sources.size}`; sources.set(url, blob.text); return url; };
URL.revokeObjectURL = () => {};
globalThis.Worker = class {
  constructor(url) {
    this.thread = new Thread(`
      const { parentPort } = require('worker_threads');
      globalThis.self = { postMessage: (m) => parentPort.postMessage(m) };
      parentPort.on('message', (data) => self.onmessage({ data }));
      ${sources.get(url)}`, { eval: true });
    this.thread.on('message', (data) => this.onmessage({ data }));
    this.thread.on('error', (error) => this.onerror({ error, message: error.message }));
  }
  postMessage(m) { this.thread.postMessage(m); }
  terminate() { this.thread.terminate(); }
};

const { runElo } = await import('./run-elo.js');
const slow = { timeoutMs: 5000 };

// 1. The two forms compiled code comes in: `compile(...).toString()` is a bare
// function, and what compileToJavaScript answers has parentheses around it.
assert.strictEqual(await runElo('function(_) { return _ * 2; }', 21, slow), 42, 'a bare function should run');
assert.strictEqual(await runElo('(function(_) { return _ * 2; })', 21, slow), 42, 'a function in parentheses should run');

// 2. A runaway computation is hard-killed.
await assert.rejects(runElo('function(_) { while (true) {} }', null, { timeoutMs: 200 }), /timed out/);

// 3. A failure of the program is the host's to see.
await assert.rejects(runElo('function(_) { throw new Error("no"); }', null, slow), /no/);

// 4. The answer is data, and a large one is refused.
await assert.rejects(runElo('function(_) { return () => 1; }', null, slow), /not data/);
await assert.rejects(
  runElo('function(_) { const s = "a".repeat(1000000); return new Array(20).fill(s); }', null, slow),
  /answer is longer/
);

console.log('browser sandbox: OK');
