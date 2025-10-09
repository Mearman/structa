import assert from "node:assert";
import { describe, it } from "node:test";
import { s } from "../../src/index";

describe("builder-helper", () => {
	it("should build snapshot using helper function", () => {
		type T = { msg: string; count: number };

		function buildSnapshot(out: T) {
			return s<T>("T", out).build();
		}

		const input: T = { msg: "hello", count: 10 };
		const snapshot = buildSnapshot(input);

		assert.strictEqual(snapshot.msg, "hello");
		assert.strictEqual(snapshot.count, 10);
	});
});
