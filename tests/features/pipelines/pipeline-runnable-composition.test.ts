import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { RunnableStructa } from "../../../src/structa.js";

describe("pipeline runnable composition", () => {
	it("composes runnables correctly", async () => {
		const a = new RunnableStructa("a", {}, async (_: unknown) => 2);
		const b = new RunnableStructa("b", {}, async (n: number) => n + 3);
		const pipe = a.pipeWithErrorHandling(b);
		const res = await pipe.run(undefined);
		assert.strictEqual(res, 5);
	});
});
