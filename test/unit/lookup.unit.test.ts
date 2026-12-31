import { describe, it } from 'node:test';
import assert from 'node:assert';
import { TextNumbers } from '../../src/lookup';
import { parse } from '../../src/parser';
import { typecheck } from '../../src/typecheck';
import { objectOf, structurallyEquals, Types } from '../../src/types';

/** Texts of 60,000 characters that differ by one, at the start, in the middle or at the end. */
const LENGTH = 60_000;
const PLACES = [0, 4_095, 4_096, LENGTH / 2, LENGTH - 1];
const long = (at?: number) => {
  const base = 'x'.repeat(LENGTH);
  return at === undefined ? base : `${base.slice(0, at)}y${base.slice(at + 1)}`;
};

describe('A long text is looked up by all of it', () => {
  it('two texts have one number exactly when they are equal', () => {
    const numbers = new TextNumbers();
    const texts = ['', 'a', 'b', '0', '0,1', long(), long().slice(1), ...PLACES.map(at => long(at))];
    const given = texts.map(text => numbers.of(text));
    assert.strictEqual(new Set(given).size, texts.length);
    assert.deepStrictEqual(texts.map(text => numbers.of(`${text}`)), given);
  });

  it('a text that spells the numbers of another one is not that one', () => {
    const numbers = new TextNumbers();
    const all = new Set([numbers.of(long())]);
    // What a long text is filed under is made of numbers, which a program can write too.
    for (let a = 0; a < 30; a++) for (let b = 0; b < 30; b++) all.add(numbers.of(`${a},${b}`));
    assert.strictEqual(all.size, 901);
  });

  it('two records are one type exactly when their long names are', () => {
    const record = (key: string) => objectOf([{ key, type: Types.int, optional: false }]);
    assert.ok(structurallyEquals(record(long()), record(long())));
    for (const at of PLACES) assert.ok(!structurallyEquals(record(long()), record(long(at))));
  });

  it('two mistakes with long names are both reported, and one is once', () => {
    const name = (at: number) => long(at).slice(0, 20_000);
    const source = `let f = fn(p ~> [p.${name(9_000)}, p.${name(9_001)}]) in [f([{a: 1}]), f([{a: 1}]), f([{a: 1}, {a: 2}])]`;
    const found = typecheck(parse(source), { strict: true }).map(({ message }) => message);
    assert.strictEqual(new Set(found).size, found.length);
    for (const at of [9_000, 9_001]) assert.strictEqual(found.filter(message => message.includes(name(at))).length, 1);
  });
});
