import { describe, it } from 'node:test';
import assert from 'node:assert';
import { Types, typeEquals, isNumeric, isTemporal, isKnown, typeName, join, structurallyEquals, EloType } from '../../src/types';

describe('Types constants', () => {
  it('should have all expected type kinds', () => {
    assert.strictEqual(Types.int.kind, 'int');
    assert.strictEqual(Types.float.kind, 'float');
    assert.strictEqual(Types.bool.kind, 'bool');
    assert.strictEqual(Types.string.kind, 'string');
    assert.strictEqual(Types.date.kind, 'date');
    assert.strictEqual(Types.datetime.kind, 'datetime');
    assert.strictEqual(Types.duration.kind, 'duration');
    assert.strictEqual(Types.any.kind, 'any');
  });
});

describe('typeEquals', () => {
  it('should return true for same types', () => {
    assert.strictEqual(typeEquals(Types.int, Types.int), true);
    assert.strictEqual(typeEquals(Types.float, Types.float), true);
    assert.strictEqual(typeEquals(Types.bool, Types.bool), true);
    assert.strictEqual(typeEquals(Types.string, Types.string), true);
    assert.strictEqual(typeEquals(Types.date, Types.date), true);
    assert.strictEqual(typeEquals(Types.datetime, Types.datetime), true);
    assert.strictEqual(typeEquals(Types.duration, Types.duration), true);
    assert.strictEqual(typeEquals(Types.any, Types.any), true);
  });

  it('should return false for different types', () => {
    assert.strictEqual(typeEquals(Types.int, Types.float), false);
    assert.strictEqual(typeEquals(Types.bool, Types.string), false);
    assert.strictEqual(typeEquals(Types.date, Types.datetime), false);
    assert.strictEqual(typeEquals(Types.int, Types.any), false);
  });

  it('should work with equivalent type objects', () => {
    const int1 = { kind: 'int' as const };
    const int2 = { kind: 'int' as const };
    assert.strictEqual(typeEquals(int1, int2), true);
  });
});

describe('isNumeric', () => {
  it('should return true for int', () => {
    assert.strictEqual(isNumeric(Types.int), true);
  });

  it('should return true for float', () => {
    assert.strictEqual(isNumeric(Types.float), true);
  });

  it('should return false for non-numeric types', () => {
    assert.strictEqual(isNumeric(Types.bool), false);
    assert.strictEqual(isNumeric(Types.string), false);
    assert.strictEqual(isNumeric(Types.date), false);
    assert.strictEqual(isNumeric(Types.datetime), false);
    assert.strictEqual(isNumeric(Types.duration), false);
    assert.strictEqual(isNumeric(Types.any), false);
  });
});

describe('isTemporal', () => {
  it('should return true for date', () => {
    assert.strictEqual(isTemporal(Types.date), true);
  });

  it('should return true for datetime', () => {
    assert.strictEqual(isTemporal(Types.datetime), true);
  });

  it('should return true for duration', () => {
    assert.strictEqual(isTemporal(Types.duration), true);
  });

  it('should return false for non-temporal types', () => {
    assert.strictEqual(isTemporal(Types.int), false);
    assert.strictEqual(isTemporal(Types.float), false);
    assert.strictEqual(isTemporal(Types.bool), false);
    assert.strictEqual(isTemporal(Types.string), false);
    assert.strictEqual(isTemporal(Types.any), false);
  });
});

describe('isKnown', () => {
  it('should return true for all concrete types', () => {
    assert.strictEqual(isKnown(Types.int), true);
    assert.strictEqual(isKnown(Types.float), true);
    assert.strictEqual(isKnown(Types.bool), true);
    assert.strictEqual(isKnown(Types.string), true);
    assert.strictEqual(isKnown(Types.date), true);
    assert.strictEqual(isKnown(Types.datetime), true);
    assert.strictEqual(isKnown(Types.duration), true);
  });

  it('should return false for any', () => {
    assert.strictEqual(isKnown(Types.any), false);
  });
});

describe('typeName', () => {
  it('should return the kind string for each type', () => {
    assert.strictEqual(typeName(Types.int), 'int');
    assert.strictEqual(typeName(Types.float), 'float');
    assert.strictEqual(typeName(Types.bool), 'bool');
    assert.strictEqual(typeName(Types.string), 'string');
    assert.strictEqual(typeName(Types.date), 'date');
    assert.strictEqual(typeName(Types.datetime), 'datetime');
    assert.strictEqual(typeName(Types.duration), 'duration');
    assert.strictEqual(typeName(Types.any), 'any');
  });
});

describe('structurallyEquals and join on deep or shared types', () => {
  // A chain of `depth` arrays around `leaf`, built without recursion.
  const nest = (leaf: EloType, depth: number): EloType => {
    let t = leaf;
    for (let i = 0; i < depth; i++) t = { kind: 'array', element: t };
    return t;
  };

  it('compares a 100,000-level type without overflowing the call stack', () => {
    const a = nest(Types.int, 100_000);
    const b = nest(Types.int, 100_000);
    assert.strictEqual(structurallyEquals(a, b), true);
  });

  it('tells two 100,000-level types apart by their leaf', () => {
    assert.strictEqual(structurallyEquals(nest(Types.int, 100_000), nest(Types.string, 100_000)), false);
  });

  it('joins deep types without overflowing the call stack', () => {
    const a = nest(Types.int, 100_000);
    const b = nest(Types.int, 100_000);
    assert.strictEqual(join([a, b]).kind, 'array');
    const union = join([a, nest(Types.string, 100_000)]);
    assert.strictEqual(union.kind, 'array');
    assert.strictEqual(union.members?.length, 2);
  });

  it('compares a type that reuses an earlier one twice in linear time', () => {
    // Each level names the previous one twice: 2^40 nodes as a tree, 40 as a graph.
    const build = (leaf: EloType) => {
      let t = leaf;
      for (let i = 0; i < 40; i++) {
        t = { kind: 'object', props: [{ key: 'a', type: t, optional: false }, { key: 'b', type: t, optional: false }] };
      }
      return t;
    };
    const started = Date.now();
    assert.strictEqual(structurallyEquals(build(Types.int), build(Types.int)), true);
    assert.strictEqual(structurallyEquals(build(Types.int), build(Types.string)), false);
    assert.ok(Date.now() - started < 2000, 'shared structure must be numbered once');
  });

  it('refuses a type that contains itself, instead of looping', () => {
    const cyclic: EloType = { kind: 'array' };
    cyclic.element = cyclic;
    assert.throws(() => structurallyEquals(cyclic, cyclic), /contain itself/);
  });
});
