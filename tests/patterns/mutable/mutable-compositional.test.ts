import assert from "node:assert";
import { describe, it } from "node:test";
import { Structa } from "../../../src/index";

describe("mutable-compositional", () => {
	it("should compose and run pipeline transformations", async () => {
		type Num = { value: number };

		const inc = new Structa<{}, Num, Num>("Inc", {}, (n) => ({
			value: n.value + 1,
		}));
		const mul = new Structa<{}, Num, Num>("Mul", {}, (n) => ({
			value: n.value * 3,
		}));

		const pipeline = inc.pipe(mul);

		const res = await pipeline.run({ value: 2 });

		// (2 + 1) * 3 = 9
		assert.strictEqual((res as Num).value, 9);
	});
});
