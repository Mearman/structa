import assert from "node:assert";
import { describe, it } from "node:test";
import { RunnableStructa } from "../../../src/index";

describe("Pipeline Pattern (pipe)", () => {
	it("should compose two runnable instances", async () => {
		const doubler = new RunnableStructa(
			"doubler",
			{},
			async (input: number) => input * 2
		);

		const adder = new RunnableStructa(
			"adder",
			{},
			async (input: number) => input + 10
		);

		const pipeline = doubler.pipeWithErrorHandling(adder);

		const result = await pipeline.run(5);
		// 5 * 2 = 10, then 10 + 10 = 20
		assert.strictEqual(result, 20);
	});

	it("should create pipeline with combined kind", async () => {
		const step1 = new RunnableStructa("step1", {}, (x: number) => x + 1);
		const step2 = new RunnableStructa("step2", {}, (x: number) => x * 3);

		const pipeline = step1.pipeWithErrorHandling(step2);

		assert.strictEqual(pipeline.kind, "step1|>step2");
	});

	it("should handle async operations in pipeline", async () => {
		const asyncFetch = new RunnableStructa(
			"fetch",
			{},
			async (id: number) => {
				// Simulate async operation
				await new Promise((resolve) => setTimeout(resolve, 10));
				return { id, data: `item-${id}` };
			}
		);

		const asyncTransform = new RunnableStructa(
			"transform",
			{},
			async (item: { id: number; data: string }) => {
				await new Promise((resolve) => setTimeout(resolve, 10));
				return item.data.toUpperCase();
			}
		);

		const pipeline = asyncFetch.pipeWithErrorHandling(asyncTransform);
		const result = await pipeline.run(42);

		assert.strictEqual(result, "ITEM-42");
	});

	it("should chain multiple pipes", async () => {
		const add5 = new RunnableStructa("add5", {}, (x: number) => x + 5);
		const multiply2 = new RunnableStructa(
			"multiply2",
			{},
			(x: number) => x * 2
		);
		const subtract3 = new RunnableStructa(
			"subtract3",
			{},
			(x: number) => x - 3
		);

		const pipeline = add5
			.pipeWithErrorHandling(multiply2)
			.pipeWithErrorHandling(subtract3);

		const result = await pipeline.run(10);
		// 10 + 5 = 15, then 15 * 2 = 30, then 30 - 3 = 27
		assert.strictEqual(result, 27);
	});

	it("should handle type transformations through pipeline", async () => {
		const parseNumber = new RunnableStructa(
			"parse",
			{},
			(input: string) => {
				return parseInt(input, 10);
			}
		);

		const isEven = new RunnableStructa("check", {}, (num: number) => {
			return num % 2 === 0;
		});

		const pipeline = parseNumber.pipeWithErrorHandling(isEven);

		assert.strictEqual(await pipeline.run("42"), true);
		assert.strictEqual(await pipeline.run("43"), false);
	});

	it("should handle synchronous runners in pipeline", async () => {
		const step1 = new RunnableStructa("sync1", {}, (x: number) => x * 2);
		const step2 = new RunnableStructa("sync2", {}, (x: number) => x + 1);

		const pipeline = step1.pipeWithErrorHandling(step2);
		const result = await pipeline.run(5);

		assert.strictEqual(result, 11);
	});

	it("should propagate errors through pipeline", async () => {
		const thrower = new RunnableStructa("thrower", {}, (x: number) => {
			if (x < 0) throw new Error("Negative input");
			return x * 2;
		});

		const adder = new RunnableStructa("adder", {}, (x: number) => x + 10);

		const pipeline = thrower.pipeWithErrorHandling(adder);

		await assert.rejects(
			async () => {
				await pipeline.run(-5);
			},
			{
				name: "Error",
				message:
					'Execution failed in "thrower|>adder": Execution failed in "thrower": Negative input',
			}
		);
	});

	it("should maintain isolated state in pipeline", async () => {
		let count1 = 0;
		let count2 = 0;

		const stateful1 = new RunnableStructa(
			"stateful1",
			{ count: 0 },
			(input: number, state) => {
				count1 += input;
				return count1;
			}
		);

		const stateful2 = new RunnableStructa(
			"stateful2",
			{ total: 0 },
			(input: number, state) => {
				count2 += input * 2;
				return count2;
			}
		);

		const pipeline = stateful1.pipeWithErrorHandling(stateful2);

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

		const addEmail = new RunnableStructa(
			"addEmail",
			{},
			(user: User): UserWithEmail => ({
				...user,
				email: `${user.name.toLowerCase()}@example.com`,
			})
		);

		const formatUser = new RunnableStructa(
			"format",
			{},
			(user: UserWithEmail) => {
				return `${user.name} (${user.age}) - ${user.email}`;
			}
		);

		const pipeline = addEmail.pipeWithErrorHandling(formatUser);
		const result = await pipeline.run({ name: "Alice", age: 30 });

		assert.strictEqual(result, "Alice (30) - alice@example.com");
	});

	it("should compose multiple stages with pipeAll using variadic tuples", async () => {
		const doubler = new RunnableStructa(
			"doubler",
			{},
			(input: number) => input * 2
		);

		const adder = new RunnableStructa(
			"adder",
			{},
			(input: number) => input + 10
		);

		const multiplier = new RunnableStructa(
			"multiplier",
			{},
			(input: number) => input * 3
		);

		const subtracter = new RunnableStructa(
			"subtracter",
			{},
			(input: number) => input - 5
		);

		// Compose all stages using pipeAll with variadic tuples
		const pipeline = doubler.pipeAll(adder, multiplier, subtracter);

		const result = await pipeline.run(5);
		// 5 * 2 = 10, then 10 + 10 = 20, then 20 * 3 = 60, then 60 - 5 = 55
		assert.strictEqual(result, 55);
		assert.strictEqual(pipeline.kind, "doubler|>adder|>multiplier|>subtracter");
	});

	it("should handle async operations in pipeAll pipeline", async () => {
		const asyncDoubler = new RunnableStructa(
			"asyncDoubler",
			{},
			async (input: number) => {
				await new Promise(resolve => setTimeout(resolve, 5));
				return input * 2;
			}
		);

		const asyncAdder = new RunnableStructa(
			"asyncAdder",
			{},
			async (input: number) => {
				await new Promise(resolve => setTimeout(resolve, 5));
				return input + 10;
			}
		);

		const syncMultiplier = new RunnableStructa(
			"syncMultiplier",
			{},
			(input: number) => input * 3
		);

		const pipeline = asyncDoubler.pipeAll(asyncAdder, syncMultiplier);
		const result = await pipeline.run(3);
		// 3 * 2 = 6, then 6 + 10 = 16, then 16 * 3 = 48
		assert.strictEqual(result, 48);
	});

	it("should work with single stage in pipeAll", async () => {
		const doubler = new RunnableStructa(
			"doubler",
			{},
			(input: number) => input * 2
		);

		const pipeline = doubler.pipeAll();
		const result = await pipeline.run(7);
		assert.strictEqual(result, 14);
		assert.strictEqual(pipeline.kind, "doubler");
	});
});
