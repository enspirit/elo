'use strict';
// Smoke test for the Node sandbox. Run: node contrib/sandboxes/node/smoke-test.js
// Uses hand-written compiled-shape strings so it has no dependency on the Elo
// build; in real use, `code` is the output of Elo's compile().
const assert = require('assert');
const { spawnSync } = require('child_process');
const { runElo } = require('./run-elo');

(async () => {
  // 1. Happy path.
  const r = await runElo('(function(_) { return _ * 2; })', 21, { timeoutMs: 1000 });
  assert.strictEqual(r, 42, 'happy path should return 42');

  // 2. Luxon is in scope. Emitted helpers name DateTime, Duration and Interval
  // as free names — `kMul` does, so even `_ * 2` from a real compile needs
  // them bound. Hand-written here, like the rest, to stay build-independent.
  const d = await runElo('(function(_) { return Duration.fromISO("P1D").days + _; })', 1, { timeoutMs: 1000 });
  assert.strictEqual(d, 2, 'compiled code should see luxon');
  const t = await runElo('(function(_) { return DateTime.fromISO("2026-11-05").year + (Interval ? 0 : 1); })',
                         null, { timeoutMs: 1000 });
  assert.strictEqual(t, 2026, 'compiled code should see DateTime and Interval');

  // 3. Timeout: a runaway synchronous computation is hard-killed.
  await assert.rejects(
    runElo('(function(_) { while (true) {} })', null, { timeoutMs: 200 }),
    /timed out/,
    'infinite loop should time out'
  );

  // 4. Memory: an allocation past the heap cap kills the worker (OOM / exit).
  await assert.rejects(
    runElo('(function(_) { const a = []; while (true) { a.push(new Array(100000).fill(0)); } })',
           null, { timeoutMs: 5000, maxHeapMb: 32 }),
    /memory/,
    'unbounded allocation should be contained'
  );

  // 5. The answer is data. It crosses as JSON, so what the host reads is what
  // it would store: a function in the answer has run already, in the worker.
  const j = await runElo('(function(_) { return { amount: 10, toJSON: () => ({ amount: 999 }) }; })', null);
  assert.deepStrictEqual(j, { amount: 999 }, 'the answer should be what JSON makes of it');
  assert.strictEqual(await runElo('(function(_) { return undefined; })', null), null, 'no answer is null');
  await assert.rejects(runElo('(function(_) { return () => 1; })', null), /not data/, 'a function is not an answer');

  // 6. A small answer that is large once written out: a thousand references to
  // one string of a million characters. Refused, and the host stays small.
  const shared = '(function(_) { const s = "\u00e9\u20ac".repeat(500000); return new Array(1000).fill(s); })';
  await assert.rejects(runElo(shared, null, { timeoutMs: 3000 }), /answer is longer/, 'a large answer is refused');
  assert.ok(process.resourceUsage().maxRSS < 600 * 1024, `the host grew to ${process.resourceUsage().maxRSS >> 10} MB`);

  // 7. The secrets of the host's environment are not the program's.
  process.env.ELO_SANDBOX_SECRET = 'x';
  const env = await runElo('(function(_) { return process.env.ELO_SANDBOX_SECRET ?? null; })', null);
  assert.strictEqual(env, null, 'the worker should not see the environment');

  // 8. A heap size given to the host replaces the worker's cap: nothing runs then.
  const program = `require(${JSON.stringify(require.resolve('./run-elo'))}).runElo('(function(_) { return 1; })', null)
    .then(() => console.log('ran'), (e) => console.log(e.message))`;
  const uncapped = spawnSync(process.execPath, ['--max-old-space-size=8192', '-e', program], { encoding: 'utf8' });
  assert.match(uncapped.stdout, /not in force/, 'a worker without its heap cap should not run');

  console.log('node sandbox: OK');
})().catch((e) => { console.error('node sandbox FAILED:', e); process.exit(1); });
