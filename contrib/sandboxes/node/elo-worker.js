'use strict';
// Worker half of the Node sandbox: evaluates one compiled Elo function and
// returns its result. Runs in an isolated worker thread whose heap is capped by
// the parent via resourceLimits; the parent also hard-kills it on timeout.
//
// `workerData.code`  — the string returned by Elo's compileToJavaScript / the
//                      `.toString()` of a `compile()` result, i.e. an
//                      expression of the form `(function(_) { ... })`.
// `workerData.input` — plain, JSON-shaped data (the `_` input).
// `workerData.maxAnswerLength` — the most characters the answer may be as JSON.
const { parentPort, workerData } = require('worker_threads');

// The compiled code references `DateTime`, `Duration` and `Interval` (luxon)
// as free names — the emitted helpers name them whatever the expression was,
// `kMul` among them — so they are passed in as *parameters* of a function built
// around the code. Indirect eval would not do: it evaluates in global scope,
// where this module's `require`d bindings are not visible, and the first
// multiplication in a real program then fails with `Duration is not defined`.
const { DateTime, Duration, Interval } = require('luxon');

// A --max-old-space-size given to the host, on its command line or in
// NODE_OPTIONS, silently replaces the heap cap of every worker. Without the cap
// a program takes gigabytes within the timeout, so it is not run at all.
const heapLimitMb = require('v8').getHeapStatistics().heap_size_limit / 2 ** 20;
if (heapLimitMb > workerData.maxHeapMb + 256) {
  throw new Error(
    `Elo: the heap cap of ${workerData.maxHeapMb} MB is not in force (the worker has ${Math.round(heapLimitMb)} MB). ` +
    'Remove --max-old-space-size from the command line and from NODE_OPTIONS of this process.'
  );
}

const fn = new Function('DateTime', 'Duration', 'Interval', `return (${workerData.code});`)(
  DateTime, Duration, Interval
);
// The answer as JSON text, refused past `max` characters while it is written.
// The count is taken as it goes: a thousand references to one long string are a
// small value and gigabytes of text, and neither the heap cap nor terminate()
// holds a copy of that size on its way to the host.
function answerOf(value, max) {
  let written = 0;
  const text = JSON.stringify(value === undefined ? null : value, (key, x) => {
    written += key.length + (typeof x === 'string' ? x.length : 1);
    if (written > max) throw new Error(`Elo: the answer is longer than ${max} characters`);
    return x;
  });
  if (text === undefined) throw new Error('Elo: the answer is not data');
  return text;
}

parentPort.postMessage(answerOf(fn(workerData.input), workerData.maxAnswerLength));
