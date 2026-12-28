import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'child_process';
import { join } from 'path';

/**
 * The typed Ruby path with a runtime input, under --optimize.
 *
 * The acceptance fixtures run with a null input, so a typed operand is always
 * a literal there and the sign never reaches a method receiver at run time.
 * This test declares the input's type, so `_.n` is a runtime field read and
 * the emitter takes the typed branch. `-_.n.abs` would parse in Ruby as
 * `-(n.abs)`, and the result would be wrong for a negative field.
 */
const ROOT = join(__dirname, '..', '..', '..');

function emitRuby(expr: string, inputType: string): string {
  return execFileSync(
    'node',
    [join(ROOT, 'bin', 'eloc'), '-t', 'ruby', '--optimize', '--input-type', inputType, '-e', expr],
    { encoding: 'utf8' },
  ).trim();
}

function runRuby(lambda: string, input: string): string {
  return execFileSync('ruby', ['-e', `p((${lambda}).call(${input}))`], { encoding: 'utf8' }).trim();
}

describe('Ruby: a negated operand as a receiver of a list method, dynamic path', () => {
  it('first(-_.n) on a runtime list does not return the negated first element', () => {
    // No input type, so `_` is dynamic and the list overload is picked. A
    // negated list is not a value, so the program must fail rather than
    // return -1 (which is -(first of [1, 2])).
    const lambda = execFileSync(
      'node',
      [join(ROOT, 'bin', 'eloc'), '-t', 'ruby', '-e', 'first(-_.n)'],
      { encoding: 'utf8' },
    ).trim();
    const probe = spawnSync('ruby', ['-e', `p((${lambda}).call({n: [1, 2]}))`], { encoding: 'utf8' });
    assert.notEqual(probe.stdout.trim(), '-1', `ruby returned ${probe.stdout.trim()}`);
  });
});

describe('Ruby: a negated operand as a method receiver, typed path', () => {
  it('abs(-_.n) on a negative Int field', () => {
    const lambda = emitRuby('abs(-_.n)', '{ n: Int }');
    assert.equal(runRuby(lambda, '{n: -3}'), '3');
  });

  it('floor(-_.x) on a positive Float field', () => {
    const lambda = emitRuby('floor(-_.x)', '{ x: Float }');
    assert.equal(runRuby(lambda, '{x: 2.5}'), '-3');
  });
});
