import assert from "node:assert";
import { describe, it } from "node:test";
import { Structa } from "../../src/index";

describe("composed-pipeline", () => {
	it("should compose and run pipeline with transformations", async () => {
		type T = { msg: string; count: number };

		const p1 = new Structa<{}, T, T>("P1", {}, (t) => ({
			...t,
			count: t.count + 1,
		}));

		const p2 = new Structa<{}, T, T>("P2", {}, (t) => ({
			...t,
			msg: t.msg.toUpperCase(),
		}));

		const composed = p1.pipe(p2);

		const input: T = { msg: "hello", count: 0 };
		const result = (await composed.run(input)) as T;

		assert.strictEqual(result.msg, "HELLO");
		assert.strictEqual(result.count, 1);
	});
});
