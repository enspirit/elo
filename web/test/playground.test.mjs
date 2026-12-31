// The built site in a real browser: what a program brought by a link can do to it.
// Run after `npm run build`: npm test
// CHROME_PATH names the browser; without it, the Chrome of the machine.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { chromium } from 'playwright-core';

const dist = new URL('../dist', import.meta.url).pathname;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
const server = createServer((request, response) => {
  let path = join(dist, new URL(request.url, 'http://site').pathname);
  if (existsSync(path) && statSync(path).isDirectory()) path = join(path, 'index.html');
  if (!existsSync(path)) return response.writeHead(404).end();
  response.writeHead(200, { 'Content-Type': TYPES[extname(path)] ?? 'text/plain' }).end(readFileSync(path));
});

// Ten thousand million steps, each allowed
const SLOW = "let xs = split(padEnd('', 100000, ','), ',') in reduce(xs, 0, fn(a, x ~> a + reduce(xs, 0, fn(b, y ~> b + 1))))";

let site, browser;
before(async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  site = `http://127.0.0.1:${server.address().port}`;
  const path = process.env.CHROME_PATH;
  browser = await chromium.launch(path ? { executablePath: path } : { channel: 'chrome' });
});
after(async () => {
  await browser?.close();
  server.close();
});

// A visitor. Nothing of a test leaves the machine: a request elsewhere is
// refused, and kept, as is whatever the policy of the page refuses.
async function visitor() {
  const context = await browser.newContext();
  const elsewhere = [], refused = [], errors = [];
  await context.route((url) => url.origin !== site, (route) => {
    elsewhere.push(route.request().url());
    return route.abort();
  });
  const page = await context.newPage();
  page.on('console', (message) => /Content Security Policy/.test(message.text()) && refused.push(message.text()));
  page.on('pageerror', (error) => errors.push(error.message));
  return { page, elsewhere, refused, errors };
}

const link = (program, input) =>
  `${site}/try?code=${encodeURIComponent(program)}&run=1${input ? `&input=${encodeURIComponent(input)}` : ''}`;
const shows = (page, selector, text) =>
  page.waitForFunction(([s, t]) => document.querySelector(s)?.textContent.includes(t), [selector, text], { timeout: 10_000 });

test('a link runs its program, on its input', async () => {
  const { page, refused, errors } = await visitor();
  await page.goto(link("{total: _.price * 2, day: D2024-01-31 + P1D}", '{"price": 21}'));
  await shows(page, '.flow-result', '{total: 42, day: D2024-02-01}');
  assert.deepEqual([refused, errors], [[], []]);
});

test('a program that does not end soon leaves the page alive, and is stopped', async () => {
  const { page } = await visitor();
  await page.goto(link(SLOW));
  await page.waitForTimeout(1_000);
  const asked = Date.now();
  await page.evaluate(() => 1);
  assert.ok(Date.now() - asked < 500, 'the page answers while the program runs');
  await shows(page, '.error', 'Stopped');
  // The visit after, without the link: the page kept the program
  await page.goto(`${site}/try`);
  await shows(page, '[data-playground-target=editor] .cm-content', 'padEnd');
  // And another program replaces it without waiting for its end
  await page.waitForTimeout(1_000);
  await page.locator('[data-playground-target=examples]').selectOption('arithmetic');
  await shows(page, '.flow-result', '14');
});

test('the four targets are shown, formatted without a script from elsewhere', async () => {
  const { page, elsewhere, refused } = await visitor();
  await page.goto(link('let a = 1, b = 2 in {x: a + b, y: [a, b]}'));
  const language = page.locator('[data-playground-target=language]');
  for (const [name, text] of [['javascript', '=> {\n'], ['ruby', '->(_) {\n'], ['sql', 'SELECT\n'], ['python', 'lambda _']]) {
    await language.selectOption(name);
    await shows(page, '.flow-code', text);
  }
  assert.deepEqual(elsewhere.filter((url) => new URL(url).host !== 'matomo.enspirit.be'), []);
  assert.deepEqual(refused, []);
});

test('every page works under its policy', async () => {
  const { page, refused, errors } = await visitor();
  for (const path of ['/', '/learn', '/reference', '/stdlib', '/targets', '/security', '/running-safely', '/blog', '/about', '/try']) {
    await page.goto(site + path);
    assert.equal(await page.evaluate(() => document.body.classList.contains('light-theme')), true, path);
    const evaluated = await page.evaluate(() => new Promise((resolve) => {
      window.ran = false;
      const script = document.createElement('script');
      script.textContent = 'window.ran = true';
      document.body.append(script);
      setTimeout(() => resolve(window.ran), 20);
    }));
    assert.equal(evaluated, false, `${path} runs a script written in the page`);
    assert.equal(refused.length, 1, `${path}: ${refused}`); // The one above
    refused.length = 0;
  }
  assert.deepEqual(errors, []);
});

test('an exercise is checked', async () => {
  const { page } = await visitor();
  await page.goto(`${site}/learn`);
  const exercise = page.locator('#ex-greeting');
  const check = exercise.locator('[data-exercises-target=checkButton]');
  await exercise.locator('.cm-content').fill('assert(1 == 2)');
  await check.click();
  await shows(page, '#ex-greeting .exercise-feedback.error', 'Assertion failed');
  const solution = await exercise.locator('[data-exercises-target=solution] pre').textContent();
  await exercise.locator('.cm-content').fill(solution.trim());
  await check.click();
  await shows(page, '#ex-greeting .exercise-feedback.success', 'All assertions passed!');
});

// What an escape from Elo would find, as no Elo program can ask: this gives the
// frame a worker of our own.
const PROBE = `onmessage = async ({ ports: [port] }) => {
  const attempt = async (f) => { try { await f(); return 'done'; } catch { return 'refused'; } };
  port.postMessage({
    origin: self.origin,
    evaluates: await attempt(() => (0, eval)('1')),
    network: await attempt(() => fetch('SITE/', { mode: 'no-cors' })),
    script: await attempt(() => importScripts('SITE/sandbox-worker.js')),
    module: await attempt(() => import('SITE/sandbox-worker.js')),
    storage: await attempt(() => new Promise((yes, no) => {
      const open = indexedDB.open('x'); open.onsuccess = yes; open.onerror = no; })),
    caches: await attempt(() => caches.open('x')),
  });
};`;

test('the sandbox reaches neither the site nor the network', async () => {
  const { page } = await visitor();
  await page.goto(`${site}/about`);
  const found = await page.evaluate((source) => new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = (event) => resolve(event.data);
    const frame = document.createElement('iframe');
    frame.setAttribute('sandbox', 'allow-scripts');
    frame.src = '/sandbox.html';
    frame.onload = () => frame.contentWindow.postMessage(source, '*', [port2]);
    document.body.append(frame);
  }), PROBE.replaceAll('SITE', site));
  assert.deepEqual(found, {
    origin: 'null', evaluates: 'done', network: 'refused', script: 'refused', module: 'refused',
    storage: 'refused', caches: 'refused',
  });
});

test('the sandbox runs nothing with the origin of the site', async () => {
  const { page } = await visitor();
  await page.goto(`${site}/sandbox.html`);
  const answered = await page.evaluate(() => new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => resolve(true);
    postMessage('onmessage = ({ ports }) => ports[0].postMessage(1)', '*', [port2]);
    setTimeout(() => resolve(false), 1_000);
  }));
  assert.equal(answered, false);
});
