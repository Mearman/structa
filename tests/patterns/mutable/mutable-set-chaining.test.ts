import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Structa } from '../../../src/structa.js';

describe('mutable set chaining', () => {
  it('mutable fluent updates the same instance', () => {
    const s = Structa.of('test', { a: 1, b: 2 });
    const before = s.state;
    s.set('a', 10).set('b', 20);
    assert.strictEqual(s.state.a, 10);
    assert.strictEqual(s.state.b, 20);
    // ensure same object reference for state wasn't returned (update replaces state)
    assert.notStrictEqual(s.state, before);
  });
});
