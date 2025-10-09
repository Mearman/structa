import assert from "node:assert";
import { describe, it } from "node:test";
import { Structa } from "../../../src/structa";
import type { Serialiser } from "../../../src/types";

describe("Declarative Pattern", () => {
	describe("toJSON", () => {
		it("should serialize state to JSON", () => {
			const instance = Structa.of("user", {
				id: 1,
				name: "Alice",
				active: true,
			});

			const json = instance.declarative().toJSON();

			assert.deepStrictEqual(json, {
				id: 1,
				name: "Alice",
				active: true,
			});
		});

		it("should handle complex nested objects", () => {
			const instance = Structa.of("complex", {
				user: { id: 1, name: "Bob" },
				tags: ["a", "b", "c"],
				metadata: { created: new Date("2024-01-01") },
			});

			const json = instance.declarative().toJSON();

			assert.ok(json);
			assert.deepStrictEqual((json as any).user, { id: 1, name: "Bob" });
			assert.deepStrictEqual((json as any).tags, ["a", "b", "c"]);
		});
	});

	describe("fromJSON", () => {
		it("should deserialize JSON blob to new Structa instance", () => {
			const original = Structa.of("user", {
				id: 1,
				name: "Alice",
				active: true,
			});

			const blob = { id: 2, name: "Bob", active: false };
			const restored = original.declarative().fromJSON(blob);

			assert.strictEqual(restored.kind, "user");
			assert.deepStrictEqual(restored.state, {
				id: 2,
				name: "Bob",
				active: false,
			});
		});

		it("should create independent instance from JSON", () => {
			const original = Structa.of("counter", { count: 5 });
			const blob = { count: 10 };

			const restored = original.declarative().fromJSON(blob);

			// Modify restored
			restored.update((s) => {
				s.count = 20;
			});

			// Original unchanged
			assert.strictEqual(original.state.count, 5);
			assert.strictEqual(restored.state.count, 20);
		});

		it("should preserve serializer when deserializing", () => {
			const customSerializer: Serialiser<{ value: string }> = {
				toJSON: (state) => ({ v: state.value.toUpperCase() }),
				fromJSON: (blob: any) => ({ value: blob.v.toLowerCase() }),
			};

			const original = Structa.of(
				"custom",
				{ value: "hello" },
				undefined,
				customSerializer
			);

			const json = original.declarative().toJSON();
			assert.deepStrictEqual(json, { v: "HELLO" });

			const restored = original.declarative().fromJSON({ v: "WORLD" });
			assert.strictEqual(restored.state.value, "world");
		});

		it("should work with custom serializer passed to declarative", () => {
			const original = Structa.of("data", { x: 1, y: 2 });

			const customSerializer: Serialiser<{ x: number; y: number }> = {
				toJSON: (state) => [state.x, state.y],
				fromJSON: (blob: any) => ({ x: blob[0], y: blob[1] }),
			};

			const json = original.declarative(customSerializer).toJSON();
			assert.deepStrictEqual(json, [1, 2]);

			const restored = original
				.declarative(customSerializer)
				.fromJSON([5, 10]);
			assert.deepStrictEqual(restored.state, { x: 5, y: 10 });
		});
	});

	describe("round-trip serialization", () => {
		it("should maintain data integrity through serialize/deserialize", () => {
			const original = Structa.of("product", {
				id: 123,
				name: "Widget",
				price: 29.99,
				inStock: true,
				tags: ["new", "featured"],
			});

			const json = original.declarative().toJSON();
			const restored = original.declarative().fromJSON(json);

			assert.deepStrictEqual(restored.state, original.state);
		});

		it("should handle empty objects", () => {
			const original = Structa.of("empty", {});
			const json = original.declarative().toJSON();
			const restored = original.declarative().fromJSON(json);

			assert.deepStrictEqual(restored.state, {});
		});
	});
});
