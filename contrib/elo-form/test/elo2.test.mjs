// What Elo 2 asks of a form: its limits, and rules that refuse to compare what is not comparable.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mount, mountPlanned, eloForm, planForm, compileChecks, loadChecks, renderForm } from './setup.mjs';

const problems = (form) => form.validate().problems.map((p) => [p.path, p.message]);
const both = (source, options, run) => { for (const make of [mount, mountPlanned]) run(make(source, options)); };

test('a rule that meets an empty field is said in words, not in those of the compiler', () => {
  const across = '{ min :? Int, max: Int(m | m > _.min) }';
  const group = 'Span = { from :? Int, to: Int }\nMain = Span(s | s.to > s.from)';
  both(across, {}, (form) => {
    form.setValue({ max: 3 });
    assert.deepEqual(problems(form), [['.max', 'This rule needs a value that is missing or of another kind: m > _.min']]);
    form.setValue({ min: 1, max: 3 });
    assert.deepEqual(problems(form), []);
    form.setValue({ min: 5, max: 3 });
    assert.deepEqual(problems(form), [['.max', 'Must satisfy: m > _.min']]);
  });
  both(group, {}, (form) => {
    form.setValue({ to: 3 });
    assert.deepEqual(problems(form), [['.', 'This rule needs a value that is missing or of another kind: s.to > s.from']]);
  });
});

test('a labelled rule that cannot be applied is named by its label', () => {
  both("{ min :? Int, max: Int(m | 'must be above the minimum': m > _.min) }", {}, (form) => {
    form.setValue({ max: 3 });
    assert.deepEqual(problems(form), [['.max', 'This rule needs a value that is missing or of another kind: must be above the minimum']]);
  });
});

test('only the rule that failed is said, though another could not be applied', () => {
  both('{ min :? Int, max: Int(m | m > 10, m > _.min) }', {}, (form) => {
    form.setValue({ max: 3 });
    assert.deepEqual(problems(form), [['.max', 'Must be greater than 10.']]);
  });
});

test('a JSON file of the wrong type is said as such, whatever the rules', () => {
  const form = mount('Main = [Int](l | length(l) > _)', { fallback: () => true });
  form.setValue('text');
  assert.doesNotMatch(form.validate().problems[0].message, /This rule needs/);
});

test('a limit of Elo refuses by name, and the option raises it', () => {
  const wide = `Main = { a: ${Array.from({ length: 10 }, (_, i) => `[Int(i | i == ${i})]`).join('|')} }`;
  let deep = 'Int';
  let value = 1;
  for (let i = 0; i < 10; i++) { deep = `{ a: ${deep} }`; value = { a: value }; }
  for (const [source, limit, v] of [[wide, 'maxUnionMembers', { a: [7] }], [deep, 'maxTypeDepth', value]]) {
    const limits = { [limit]: 20 };
    assert.throws(() => eloForm(source), new RegExp(`'${limit}'`));
    assert.throws(() => planForm(source), new RegExp(`'${limit}'`));
    assert.throws(() => compileChecks(source), new RegExp(`'${limit}'`));
    const page = mount(source, { limits });
    page.setValue(v);
    assert.equal(page.validate().valid, true);
    const planned = renderForm(planForm(source, { limits }), { checks: loadChecks(source, { limits }), value: v });
    assert.equal(planned.validate().valid, true);
  }
  assert.throws(() => eloForm('Int', { limits: { maxFields: 3 } }), /'maxFields' is not a limit/);
});

test('a limit met when the checks run is the option\'s too', () => {
  const source = '{ d: . }';
  const value = { d: Array.from({ length: 300 }).reduce((a) => [a], 1) };
  for (const [limits, valid] of [[undefined, false], [{ maxValueDepth: 1000 }, true]]) {
    const page = mount(source, { limits });
    page.setValue(value);
    assert.equal(page.validate().valid, valid);
    const planned = mountPlanned(source, { limits });
    planned.setValue(value);
    assert.equal(planned.validate().valid, valid);
  }
});

test('hundreds of types stay one program, which answers for each of them', () => {
  const n = 500;
  const source = `{ ${Array.from({ length: n }, (_, i) => `f${i}: Int(i | i > ${i})`).join(', ')} }`;
  const text = compileChecks(source);
  assert.equal(text.match(/function pRead/g).length, 1);
  const form = mountPlanned(source);
  form.setValue(Object.fromEntries(Array.from({ length: n }, (_, i) => [`f${i}`, i % 7 ? i + 1 : i])));
  assert.deepEqual(form.validate().problems.map((p) => p.path), Array.from({ length: n }, (_, i) => i).filter((i) => i % 7 === 0).map((i) => `.f${i}`));
});

test('checks written by an older version are refused, with what to do', () => {
  assert.throws(() => renderForm(planForm('Int'), { checks: { version: 1, programs: [], nodes: {}, rules: {} } }), /compileChecks\(\) again/);
});

test('the way the README gives to accept an empty field works', () => {
  both('{ min :? Int, max: Int(m | isNull(_.min) or m > _.min) }', {}, (form) => {
    form.setValue({ max: 3 });
    assert.deepEqual(problems(form), []);
    form.setValue({ min: 5, max: 3 });
    assert.equal(form.validate().valid, false);
  });
});
