import assert from "node:assert";
import { describe, it } from "node:test";
import type { Serialiser } from "../../../src/index";

describe("serialization", () => {
	it("should serialize and deserialize data", () => {
		type T = { msg: string; count: number };

		const ser: Serialiser<T> = {
			toJSON: (t) => JSON.stringify(t),
			fromJSON: (b) => JSON.parse(b as string) as T,
		};

		const original: T = { msg: "test", count: 42 };
		const serialized = ser.toJSON(original);
		const deserialized = ser.fromJSON(serialized);

		assert.strictEqual(typeof serialized, "string");
		assert.strictEqual(deserialized.msg, "test");
		assert.strictEqual(deserialized.count, 42);
	});
});
