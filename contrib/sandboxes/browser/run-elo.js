// Browser resource sandbox for compiled Elo.
//
// Runs the compiled function in a Web Worker and hard-kills it on timeout. The
// input is passed by postMessage (structured clone), which also enforces the
// data-only contract. Browsers cannot cap a worker's memory directly, so the
// timeout is the main lever — keep inputs small and prefer server-side
// evaluation for untrusted expressions.
//
//   import { compile } from '@enspirit/elo';
//   const fn = compile(expression, { runtime: { DateTime, Duration } });
//   const result = await runElo(fn.toString(), input, { timeoutMs: 500 });
//
// If an expression uses dates, make luxon's DateTime/Duration available inside
// the worker (importScripts a bundle, or inline them into the worker source).
export function runElo(code, input, { timeoutMs = 500, maxAnswerLength = 10_000_000 } = {}) {
  const workerSource = `
    // The answer as JSON text, refused past \`max\` characters while it is written.
    // The count is taken as it goes: a thousand references to one long string are a
    // small value and gigabytes of text, and neither the heap cap nor terminate()
    // holds a copy of that size on its way to the host.
    function answerOf(value, max) {
      let written = 0;
      const text = JSON.stringify(value === undefined ? null : value, (key, x) => {
        written += key.length + (typeof x === 'string' ? x.length : 1);
        if (written > max) throw new Error(\`Elo: the answer is longer than \${max} characters\`);
        return x;
      });
      if (text === undefined) throw new Error('Elo: the answer is not data');
      return text;
    }

    self.onmessage = (e) => {
      // In parentheses: compile(...).toString() is a function without a name, which
      // is an expression and not a statement.
      const fn = (0, eval)('(' + e.data.code + ')');
      self.postMessage(answerOf(fn(e.data.input), e.data.maxAnswerLength));
    };
  `;
  const url = URL.createObjectURL(new Blob([workerSource], { type: 'text/javascript' }));
  const worker = new Worker(url);

  return new Promise((resolve, reject) => {
    const done = (fn) => { clearTimeout(timer); worker.terminate(); URL.revokeObjectURL(url); fn(); };
    const timer = setTimeout(() => done(() => reject(new Error(`Elo: evaluation timed out after ${timeoutMs}ms`))), timeoutMs);
    worker.onmessage = (e) => done(() => resolve(JSON.parse(e.data)));
    worker.onerror = (e) => done(() => reject(e.error || new Error(e.message)));
    worker.postMessage({ code, input, maxAnswerLength });
  });
}
