import { describe, it } from 'node:test';
import assert from 'node:assert';
import { spawnSync } from 'node:child_process';
import { getPrelude } from '../../src/preludes/index';

// kApply must call an Elo function only. `callable` also accepts a host class
// (int, a type) and a bound method of a host object, which would run host code.
// Runs the real prelude under python3 -I, so it needs python3 on PATH.
function runPython(script: string): string {
  const result = spawnSync('python3', ['-I', '-c', getPrelude('python') + '\n' + script], { encoding: 'utf8' });
  if (result.error) throw result.error;
  assert.strictEqual(result.status, 0, result.stderr);
  return result.stdout.trim();
}

describe('Python kApply accepts only an Elo function', () => {
  it('still calls a lambda', () => {
    assert.strictEqual(runPython('print(kApply(lambda x: x + 1, 1))'), '2');
  });

  it('refuses a host class with an Elo failure, not a call', () => {
    const out = runPython(`
try:
    print('CALLED', kApply(int, '7'))
except EloFailure as e:
    print('FAILURE', e.kind if hasattr(e, 'kind') else '')
`);
    assert.match(out, /^FAILURE/, `expected a failure, got: ${out}`);
  });

  it('refuses a bound method of a host object with an Elo failure', () => {
    const out = runPython(`
class Host:
    def run(self):
        return 'HOST RAN'
try:
    print('CALLED', kApply(Host().run))
except EloFailure:
    print('FAILURE')
`);
    assert.match(out, /^FAILURE/, `expected a failure, got: ${out}`);
  });
});
