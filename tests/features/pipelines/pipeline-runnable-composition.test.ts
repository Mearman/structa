import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Structa } from '../../../src/structa.js';

describe('pipeline runnable composition', () => {
  it('composes runnables correctly', async () => {
    const a = Structa.of('a', {}, async (_: unknown) => 2);
    const b = Structa.of('b', {}, async (n: number) => n + 3);
    const pipe = a.pipe(b);
    const res = await (pipe as any).run(undefined);
    assert.strictEqual(res, 5);
  });
});