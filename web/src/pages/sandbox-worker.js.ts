/**
 * `src/sandbox/worker.ts` in one file. The sandbox has no network, so the
 * worker cannot load a second one: Vite's own bundling of workers does not do,
 * as it leaves the imports in place on the development server.
 */
import { build } from 'vite';
import { resolve } from 'node:path';

export async function GET() {
  const built = await build({
    configFile: false,
    logLevel: 'warn',
    resolve: { alias: { '@enspirit/elo': resolve('../src/index.ts') } },
    build: {
      write: false,
      lib: { entry: resolve('src/sandbox/worker.ts'), formats: ['iife'], name: 'sandbox' },
    },
  });
  const [{ output }] = built as unknown as [{ output: { code: string }[] }];
  return new Response(output[0].code, { headers: { 'Content-Type': 'text/javascript' } });
}
