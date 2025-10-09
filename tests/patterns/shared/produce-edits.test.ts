import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Structa } from '../../../src/structa.js';

describe('produce edits', () => {
  it('performs multi-step edits on a clone', () => {
    const base = Structa.of('prod', { a: 0, b: 0 });
    const produced = base.produce(draft => {
      draft.set('a', 5);
      draft.set('b', 6);
    });
    assert.strictEqual(base.state.a, 0);
    assert.strictEqual(produced.state.a, 5);
    assert.strictEqual(produced.state.b, 6);
  });
});