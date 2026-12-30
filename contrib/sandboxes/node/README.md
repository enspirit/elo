# Node.js sandbox

Runs compiled Elo in a `worker_threads` worker: a V8 heap cap
(`resourceLimits.maxOldGenerationSizeMb`), execution off the main event loop,
and a hard `worker.terminate()` on timeout.

```js
const { compile } = require('@enspirit/elo');
const { DateTime, Duration } = require('luxon');
const { runElo } = require('./run-elo');

const fn = compile("_ * 2", { runtime: { DateTime, Duration } });
const result = await runElo(fn.toString(), 21, { timeoutMs: 1000, maxHeapMb: 64 });
// => 42
```

- `elo-worker.js` requires `luxon` (an Elo runtime dependency); install it where
  the worker runs.
- The answer comes back as JSON, at most `maxAnswerLength` characters of it
  (10,000,000 by default).
- **Do not start the host with `--max-old-space-size`**, on the command line or
  in `NODE_OPTIONS`: it silently replaces the heap cap of every worker. The
  worker checks, and refuses to run without its cap. A host that needs the
  option runs the sandbox in a child process without it.
- A worker limits resources, not access: it sees no environment variables, and
  it can still read the files the host can. What keeps a program from them is
  the code Elo emits. For a second barrier, run a child process as another user.
- Compile in your trusted process; only the compiled *output* runs in the worker.
- Why not `vm` + its `timeout`? It interrupts synchronous CPU-bound work but does
  **not** cap memory, runs on the main event loop, and is not an isolation
  boundary. Use a worker for untrusted expressions.

Smoke test: `node smoke-test.js`.
