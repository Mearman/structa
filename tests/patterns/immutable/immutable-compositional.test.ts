import assert from "node:assert";
import { describe, it } from "node:test";
import { RunnableStructa } from "../../../src/index";

describe("immutable-compositional", () => {
	it("should compose and run pipeline transformations", async () => {
		type Num = { value: number };

		const inc = new RunnableStructa("Inc", {}, (n: Num) => ({
			value: n.value + 1,
		}));
		const dbl = new RunnableStructa("Dbl", {}, (n: Num) => ({
			value: n.value * 2,
		}));

		const pipeline = inc.pipeWithErrorHandling(dbl);

		const out = await pipeline.run({ value: 3 });

		// (3 + 1) * 2 = 8
		assert.strictEqual(out.value, 8);
	});
});
