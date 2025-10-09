import assert from "node:assert";
import { describe, it } from "node:test";
import { RunnableStructa } from "../../../src/index";

describe("pipeline", () => {
	it("should execute pipeline with multiple steps", async () => {
		type Data = { x: number };

		const step1 = new RunnableStructa("Step1", {}, (d: Data) => ({
			x: d.x + 1,
		}));
		const step2 = new RunnableStructa("Step2", {}, (d: Data) => ({
			x: d.x * 10,
		}));

		const pipeline = step1.pipeWithErrorHandling(step2);

		const out = await pipeline.run({ x: 2 });

		// (2 + 1) * 10 = 30
		assert.strictEqual((out as Data).x, 30);
	});
});
