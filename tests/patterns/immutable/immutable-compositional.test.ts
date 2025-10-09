import assert from "node:assert";
import { describe, it } from "node:test";
import { Structa } from "../../../src/index";

describe("immutable-compositional", () => {
	it("should compose and run pipeline transformations", async () => {
		type Num = { value: number };

		const inc = new Structa<{}, Num, Num>("Inc", {}, (n) => ({
			value: n.value + 1,
		}));
		const dbl = new Structa<{}, Num, Num>("Dbl", {}, (n) => ({
			value: n.value * 2,
		}));

		const pipeline = inc.pipe(dbl);

		const out = await pipeline.run({ value: 3 });

		// (3 + 1) * 2 = 8
		assert.strictEqual(out.value, 8);
	});
});
