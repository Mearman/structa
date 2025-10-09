import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Structa } from '../../../src/structa.js';

describe('immutable transform', () => {
  it('returns a new instance and leaves original unchanged', () => {
    const s0 = Structa.of('test', { x: 1 });
    const sImmutable = s0.asImmutable();
    const s1 = sImmutable.transform('x', 42);
    assert.strictEqual(s0.state.x, 1);
    assert.strictEqual(s1.state.x, 42);
    assert.notStrictEqual(s1, s0);
  });
});