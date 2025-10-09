import assert from "node:assert";
import { describe, it } from "node:test";
import { RunnableStructa } from "../../../src/index";

describe("mutable-compositional", () => {
	it("should compose and run pipeline transformations", async () => {
		type Num = { value: number };

		const inc = new RunnableStructa("Inc", {}, (n: Num) => ({
			value: n.value + 1,
		}));
		const mul = new RunnableStructa("Mul", {}, (n: Num) => ({
			value: n.value * 3,
		}));

		const pipeline = inc.pipeWithErrorHandling(mul);

		const res = await pipeline.run({ value: 2 });

		// (2 + 1) * 3 = 9
		assert.strictEqual((res as Num).value, 9);
	});
});
