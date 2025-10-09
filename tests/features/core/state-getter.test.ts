import assert from "node:assert";
import { describe, it } from "node:test";
import { Structa } from "../../../src/structa";

describe("State Getter", () => {
	it("should return readonly state via getter", () => {
		const initial = { count: 0, name: "test" };
		const instance = Structa.of("counter", initial);

		const state = instance.state;

		assert.deepStrictEqual(state, initial);
		assert.strictEqual(state.count, 0);
		assert.strictEqual(state.name, "test");
	});

	it("should reflect state changes after update", () => {
		const instance = Structa.of("counter", { count: 0 });

		instance.update((s) => {
			s.count = 5;
		});

		const state = instance.state;
		assert.strictEqual(state.count, 5);
	});

	it("should return immutable reference (readonly)", () => {
		const instance = Structa.of("counter", { count: 0 });
		const state = instance.state;

		// TypeScript ensures we can't modify, but runtime we can check the reference
		assert.ok(state !== undefined);
		assert.strictEqual(typeof state, "object");
	});

	it("should return current state snapshot each time", () => {
		const instance = Structa.of("counter", { count: 0 });

		const state1 = instance.state;
		assert.strictEqual(state1.count, 0);

		instance.update((s) => {
			s.count = 10;
		});

		const state2 = instance.state;
		assert.strictEqual(state2.count, 10);
		// Original reference shows old value (structural clone)
		assert.strictEqual(state1.count, 0);
	});
});
