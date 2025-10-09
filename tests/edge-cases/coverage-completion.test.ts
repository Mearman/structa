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
			const original = Structa.of("custom", { data: "test" }, undefined, {
				toJSON: (s) => ({ d: s.data }),
				fromJSON: (b: any) => ({ data: b.d }),
			});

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

	describe("pipe method full execution", () => {
		it("should execute pipe with async runner", async () => {
			const step1 = Structa.of("s1", {}, async (x: number) => x + 1);
			const step2 = Structa.of("s2", {}, async (x: number) => x * 2);

			const pipeline = step1.pipe(step2);
			const result = await pipeline.run(5);

			assert.strictEqual(result, 12);
			assert.strictEqual(pipeline.kind, "s1|>s2");
		});

		it("should execute pipe with sync runner", async () => {
			const step1 = Structa.of("s1", {}, (x: number) => x + 1);
			const step2 = Structa.of("s2", {}, (x: number) => x * 2);

			const pipeline = step1.pipe(step2);
			const result = await pipeline.run(5);

			assert.strictEqual(result, 12);
		});

		it("should execute chained pipes", async () => {
			const s1 = Structa.of("s1", {}, (x: number) => x + 1);
			const s2 = Structa.of("s2", {}, (x: number) => x * 2);
			const s3 = Structa.of("s3", {}, (x: number) => x - 3);

			const p1 = s1.pipe(s2);
			const p2 = p1.pipe(s3);

			const result = await p2.run(10);
			assert.strictEqual(result, 19);
		});
	});
});
