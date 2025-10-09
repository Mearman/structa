import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Structa } from '../../../src/structa.js';

describe('builder snapshot', () => {
  it('produces immutable snapshot', () => {
    const s = Structa.of('b', { p: 1 });
    const snap = (s.builder as any).with({ q: 2 }).build();
    assert.strictEqual(s.state.p, 1);
    assert.strictEqual((snap as any).p, 1);
    assert.strictEqual((snap as any).q, 2);
  });
});