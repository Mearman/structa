import assert from "node:assert";
import { describe, it } from "node:test";
import { Structa } from "../../../src/structa";

describe("Pipeline Pattern (pipe)", () => {
	it("should compose two runnable instances", async () => {
		const doubler = Structa.of(
			"doubler",
			{},
			async (input: number) => input * 2
		);

		const adder = Structa.of(
			"adder",
			{},
			async (input: number) => input + 10
		);

		const pipeline = doubler.pipe(adder);

		const result = await pipeline.run(5);
		// 5 * 2 = 10, then 10 + 10 = 20
		assert.strictEqual(result, 20);
	});

	it("should create pipeline with combined kind", async () => {
		const step1 = Structa.of("step1", {}, (x: number) => x + 1);
		const step2 = Structa.of("step2", {}, (x: number) => x * 3);

		const pipeline = step1.pipe(step2);

		assert.strictEqual(pipeline.kind, "step1|>step2");
	});

	it("should handle async operations in pipeline", async () => {
		const asyncFetch = Structa.of("fetch", {}, async (id: number) => {
			// Simulate async operation
			await new Promise((resolve) => setTimeout(resolve, 10));
			return { id, data: `item-${id}` };
		});

		const asyncTransform = Structa.of(
			"transform",
			{},
			async (item: { id: number; data: string }) => {
				await new Promise((resolve) => setTimeout(resolve, 10));
				return item.data.toUpperCase();
			}
		);

		const pipeline = asyncFetch.pipe(asyncTransform);
		const result = await pipeline.run(42);

		assert.strictEqual(result, "ITEM-42");
	});

	it("should chain multiple pipes", async () => {
		const add5 = Structa.of("add5", {}, (x: number) => x + 5);
		const multiply2 = Structa.of("multiply2", {}, (x: number) => x * 2);
		const subtract3 = Structa.of("subtract3", {}, (x: number) => x - 3);

		const pipeline = add5.pipe(multiply2).pipe(subtract3);

		const result = await pipeline.run(10);
		// 10 + 5 = 15, then 15 * 2 = 30, then 30 - 3 = 27
		assert.strictEqual(result, 27);
	});

	it("should handle type transformations through pipeline", async () => {
		const parseNumber = Structa.of("parse", {}, (input: string) => {
			return parseInt(input, 10);
		});

		const isEven = Structa.of("check", {}, (num: number) => {
			return num % 2 === 0;
		});

		const pipeline = parseNumber.pipe(isEven);

		assert.strictEqual(await pipeline.run("42"), true);
		assert.strictEqual(await pipeline.run("43"), false);
	});

	it("should handle synchronous runners in pipeline", async () => {
		const step1 = Structa.of("sync1", {}, (x: number) => x * 2);
		const step2 = Structa.of("sync2", {}, (x: number) => x + 1);

		const pipeline = step1.pipe(step2);
		const result = await pipeline.run(5);

		assert.strictEqual(result, 11);
	});

	it("should propagate errors through pipeline", async () => {
		const thrower = Structa.of("thrower", {}, (x: number) => {
			if (x < 0) throw new Error("Negative input");
			return x * 2;
		});

		const adder = Structa.of("adder", {}, (x: number) => x + 10);

		const pipeline = thrower.pipe(adder);

		await assert.rejects(
			async () => {
				await pipeline.run(-5);
			},
			{
				name: "Error",
				message: "Negative input",
			}
		);
	});

	it("should maintain isolated state in pipeline", async () => {
		let count1 = 0;
		let count2 = 0;

		const stateful1 = Structa.of(
			"stateful1",
			{ count: 0 },
			(input: number, state) => {
				count1 += input;
				return count1;
			}
		);

		const stateful2 = Structa.of(
			"stateful2",
			{ total: 0 },
			(input: number, state) => {
				count2 += input * 2;
				return count2;
			}
		);

		const pipeline = stateful1.pipe(stateful2);

		const result = await pipeline.run(5);
		// stateful1: count = 5, returns 5
		// stateful2: total = 10, returns 10
		assert.strictEqual(result, 10);
		assert.strictEqual(count1, 5);
		assert.strictEqual(count2, 10);
	});

	it("should handle complex data flow", async () => {
		interface User {
			name: string;
			age: number;
		}

		interface UserWithEmail extends User {
			email: string;
		}

		const addEmail = Structa.of(
			"addEmail",
			{},
			(user: User): UserWithEmail => ({
				...user,
				email: `${user.name.toLowerCase()}@example.com`,
			})
		);

		const formatUser = Structa.of("format", {}, (user: UserWithEmail) => {
			return `${user.name} (${user.age}) - ${user.email}`;
		});

		const pipeline = addEmail.pipe(formatUser);
		const result = await pipeline.run({ name: "Alice", age: 30 });

		assert.strictEqual(result, "Alice (30) - alice@example.com");
	});
});
