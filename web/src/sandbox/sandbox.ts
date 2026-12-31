/**
 * The programs of the site run away from the site.
 *
 * A link to the playground brings a program that a stranger wrote, and it runs
 * when the page opens. It is compiled, formatted and run in a worker
 * (`worker.ts`), so that it cannot freeze the tab, and it is stopped after
 * `TIME_LIMIT`. The worker belongs to a frame (`public/sandbox.html`) that has no
 * origin and a policy without network. If a program escaped from Elo one day, it
 * would find there no page, no storage and nobody to talk to.
 *
 * What comes back is text, and nothing else: the page must never read it as HTML.
 */
import type { Answer, Request } from './worker';

const BASE_URL = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');

/** How long one request may take, in milliseconds. */
const TIME_LIMIT = 5_000;
/** How long the sandbox may take to load. */
const LOAD_LIMIT = 30_000;

type Job = { request: Request; resolve: (text: string | null) => void; reject: (error: Error) => void };

export class Sandbox {
  private frame: HTMLIFrameElement | null = null;
  private port: MessagePort | null = null;
  private timer: number | undefined;
  private current: Job | null = null;
  private waiting: Job[] = [];
  private static source: Promise<string> | null = null;

  /**
   * The text the sandbox answers, or null when a later request made this one
   * useless. Requests are served one at a time, in order, and one that waits is
   * replaced by the next of its kind.
   */
  ask(request: Request): Promise<string | null> {
    return new Promise((resolve, reject) => {
      this.drop((job) => job.request.kind === request.kind);
      this.waiting.push({ request, resolve, reject });
      this.next();
    });
  }

  /** Stops what is running, if it is of this kind. What waits is kept. */
  cancel(kind: Request['kind']) {
    this.drop((job) => job.request.kind === kind);
    if (this.current?.request.kind !== kind) return;
    const { resolve } = this.current;
    this.kill();
    resolve(null);
    this.next();
  }

  /** Stops everything. */
  close() {
    this.drop(() => true);
    this.current?.resolve(null);
    this.kill();
  }

  private drop(which: (job: Job) => boolean) {
    this.waiting.filter(which).forEach((job) => job.resolve(null));
    this.waiting = this.waiting.filter((job) => !which(job));
  }

  private next() {
    if (this.current || this.waiting.length === 0) return;
    const job = this.current = this.waiting.shift()!;
    if (this.port) this.send(job);
    else this.start(job);
  }

  private send(job: Job) {
    this.limit(TIME_LIMIT, `Stopped: this took more than ${TIME_LIMIT / 1000} seconds`);
    this.port!.postMessage(job.request);
  }

  private limit(delay: number, message: string) {
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.fail(message), delay);
  }

  private fail(message: string) {
    const job = this.current;
    this.kill();
    job?.reject(new Error(message));
    this.next();
  }

  /** Without its frame, a worker ends at once, whatever it is doing. */
  private kill() {
    clearTimeout(this.timer);
    this.port?.close();
    this.frame?.remove();
    this.port = this.frame = this.current = null;
  }

  private async start(job: Job) {
    this.limit(LOAD_LIMIT, 'The sandbox that runs the programs did not load');
    Sandbox.source ??= fetch(`${BASE_URL}/sandbox-worker.js`).then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.text();
    });
    let source: string;
    try {
      source = await Sandbox.source;
    } catch {
      Sandbox.source = null; // Another request tries again
      if (this.current === job) this.fail('The sandbox that runs the programs did not load');
      return;
    }
    if (this.current !== job) return; // Cancelled meanwhile

    const { port1: port, port2 } = new MessageChannel();
    const frame = document.createElement('iframe');
    frame.setAttribute('sandbox', 'allow-scripts');
    frame.hidden = true;
    frame.src = `${BASE_URL}/sandbox.html`;
    // '*', as a frame without an origin cannot be named. Nothing here is a secret.
    frame.onload = () => frame.contentWindow?.postMessage(source, '*', [port2]);
    this.frame = frame;

    port.onmessage = () => {
      port.onmessage = ({ data }: MessageEvent<Answer>) => this.answer(data);
      this.port = port;
      if (this.current) this.send(this.current);
    };
    document.body.append(frame);
  }

  private answer({ ok, text }: Answer) {
    clearTimeout(this.timer);
    const job = this.current;
    this.current = null;
    if (ok) job?.resolve(String(text));
    else job?.reject(new Error(String(text)));
    this.next();
  }
}
