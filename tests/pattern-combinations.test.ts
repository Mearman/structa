import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Structa } from '../src/structa.js';

describe('Structa pattern combinations', () => {
  it('mutable fluent updates the same instance', () => {
    const s = Structa.of('test', { a: 1, b: 2 });
    const before = s.state;
    s.set('a', 10).set('b', 20);
  assert.strictEqual(s.state.a, 10);
  assert.strictEqual(s.state.b, 20);
  // ensure same object reference for state wasn't returned (update replaces state)
  assert.notStrictEqual(s.state, before);
  });

  it('immutable transform returns a new instance and leaves original unchanged', () => {
    const s0 = Structa.of('test', { x: 1 });
    const sImmutable = s0.asImmutable();
    const s1 = sImmutable.transform('x', 42);
  assert.strictEqual(s0.state.x, 1);
  assert.strictEqual(s1.state.x, 42);
  assert.notStrictEqual(s1, s0);
  });

  it('produce performs multi-step edits on a clone', () => {
    const base = Structa.of('prod', { a: 0, b: 0 });
    const produced = base.produce(draft => {
      draft.set('a', 5);
      draft.set('b', 6);
    });
    assert.strictEqual(base.state.a, 0);
    assert.strictEqual(produced.state.a, 5);
    assert.strictEqual(produced.state.b, 6);
  });

  it('builder produces immutable snapshot', () => {
    const s = Structa.of('b', { p: 1 });
    const snap = (s.builder as any).with({ q: 2 }).build();
  assert.strictEqual(s.state.p, 1);
  assert.strictEqual((snap as any).p, 1);
  assert.strictEqual((snap as any).q, 2);
  });

  it('factory.clone creates an independent instance', () => {
    const base = Structa.of('f', { t: 1 });
    const child = (base.factory as any).clone({ t: 2 });
  assert.strictEqual(base.state.t, 1);
  assert.strictEqual(child.state.t, 2);
  // mutating child should not affect base
  child.set('t', 3);
  assert.strictEqual(child.state.t, 3);
  assert.strictEqual(base.state.t, 1);
  });

  it('pipeline composes runnables correctly', async () => {
    const a = Structa.of('a', {}, async (_: unknown) => 2);
    const b = Structa.of('b', {}, async (n: number) => n + 3);
    const pipe = a.pipe(b);
    const res = await (pipe as any).run(undefined);
  assert.strictEqual(res, 5);
  });

  it('merge creates an immutable snapshot with merged fields', () => {
    const s = Structa.of('m', { a: 1 });
    const merged = s.merge({ b: 2 } as any);
  assert.strictEqual((merged as any).a, 1);
  assert.strictEqual((merged as any).b, 2);
  });
});
