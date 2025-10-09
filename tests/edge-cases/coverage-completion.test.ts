import assert from "node:assert";
import { describe, it } from "node:test";
import { Structa } from "../../src/structa";

describe("Core API Coverage", () => {
	describe("state getter direct access", () => {
		it("should access state property directly", () => {
			const s = Structa.of("test", { value: 42 });
			// Direct property access
			const state = s.state;
			assert.strictEqual(state.value, 42);
		});

		it("should access state multiple times", () => {
			const s = Structa.of("test", { count: 1 });
			const s1 = s.state;
			const s2 = s.state;
			const s3 = s.state;
			assert.strictEqual(s1.count, 1);
			assert.strictEqual(s2.count, 1);
			assert.strictEqual(s3.count, 1);
		});
	});

	describe("declarative fromJSON direct execution", () => {
		it("should execute fromJSON with all branches", () => {
			const original = Structa.of("original", { x: 1, y: 2 });

			// Call fromJSON to ensure full execution
			const declarativeAPI = original.declarative();
			const restored = declarativeAPI.fromJSON({ x: 10, y: 20 });

			assert.strictEqual(restored.kind, "original");
			assert.deepStrictEqual(restored.state, { x: 10, y: 20 });
		});

		it("should execute fromJSON with custom serializer", () => {
			const original = Structa.of(
				"custom",
				{ data: "test" },
				{
					toJSON: (s) => ({ d: s.data }),
					fromJSON: (b: any) => ({ data: b.d }),
				}
			);

			const result = original.declarative().fromJSON({ d: "restored" });
			assert.strictEqual(result.state.data, "restored");
		});

		it("should execute fromJSON multiple times", () => {
			const base = Structa.of("base", { n: 0 });
			const api = base.declarative();

			const r1 = api.fromJSON({ n: 1 });
			const r2 = api.fromJSON({ n: 2 });
			const r3 = api.fromJSON({ n: 3 });

			assert.strictEqual(r1.state.n, 1);
			assert.strictEqual(r2.state.n, 2);
			assert.strictEqual(r3.state.n, 3);
		});
	});
});
