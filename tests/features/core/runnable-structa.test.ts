import assert from "node:assert";
import { describe, it } from "node:test";
import { RunnableStructa } from "../../../src/index";

describe("RunnableStructa", () => {
	it("should create a RunnableStructa with withRunner", () => {
		const runnable = new RunnableStructa<{}, number, number>("test", {
			value: 1,
		}).withRunner((input, state) => input * 2);

		const result = runnable.run(5);
		assert.strictEqual(result, 10);
	});

	it("should enhance errors with context", async () => {
		const runnable = new RunnableStructa<{}, null, never>(
			"failing",
			{}
		).withRunner((input, state) => {
			throw new Error("Original error");
		});

		await assert.rejects(async () => runnable.run(null), {
			name: "Error",
			message: 'Execution failed in "failing": Original error',
		});
	});

	it("should handle async runners", async () => {
		const runnable = new RunnableStructa<{}, number, number>("async", {
			delay: 10,
		}).withRunner(async (input, state) => {
			await new Promise((resolve) => setTimeout(resolve, 1));
			return input + 1;
		});

		const result = await runnable.run(5);
		assert.strictEqual(result, 6);
	});

	it("should compose pipelines with error handling", async () => {
		const step1 = new RunnableStructa<{}, number, number>(
			"step1",
			{}
		).withRunner((x, state) => x + 1);

		const step2 = new RunnableStructa<{}, number, number>(
			"step2",
			{}
		).withRunner((x, state) => x * 2);

		const pipeline = step1.pipeWithErrorHandling(step2);

		const result = await pipeline.run(3);
		assert.strictEqual(result, 8); // (3 + 1) * 2
	});

	it("should handle errors in pipelines with error handler", async () => {
		const failingStep = new RunnableStructa<{}, number, number>(
			"failing",
			{}
		).withRunner((input, state) => {
			throw new Error("Step failed");
		});

		const successStep = new RunnableStructa<{}, number, number>(
			"success",
			{}
		).withRunner((x, state) => x * 2);

		const pipeline = failingStep.pipeWithErrorHandling(
			successStep,
			(error, input) => {
				return 42; // Return fallback value
			}
		);

		const result = await pipeline.run(5);
		assert.strictEqual(result, 42);
	});

	it("should propagate errors in pipelines without error handler", async () => {
		const failingStep = new RunnableStructa<{}, number, number>(
			"failing",
			{}
		).withRunner((input, state) => {
			throw new Error("Step failed");
		});

		const successStep = new RunnableStructa<{}, number, number>(
			"success",
			{}
		).withRunner((x, state) => x * 2);

		const pipeline = failingStep.pipeWithErrorHandling(successStep);

		await assert.rejects(async () => pipeline.run(5), {
			name: "Error",
			message:
				'Execution failed in "failing|>success": Execution failed in "failing": Step failed',
		});
	});

	it("should support retry functionality", async () => {
		let attempts = 0;
		const retryable = new RunnableStructa<{}, null, string>("retryable", {})
			.withRunner((input, state) => {
				attempts++;
				if (attempts < 3) {
					throw new Error("Temporary failure");
				}
				return "success";
			})
			.withRetry(3, 1); // 3 retries, 1ms delay

		const result = await retryable.run(null);
		assert.strictEqual(result, "success");
		assert.strictEqual(attempts, 3);
	});

	it("should support timeout functionality", async () => {
		const slowRunner = new RunnableStructa<{}, null, string>("slow", {})
			.withRunner(async (input, state) => {
				await new Promise((resolve) => setTimeout(resolve, 100));
				return "done";
			})
			.withTimeout(10); // 10ms timeout

		await assert.rejects(async () => slowRunner.run(null), {
			name: "Error",
			message:
				'Execution failed in "slow(timeout:10ms)": RunnableStructa "slow" timed out after 10ms',
		});
	});

	it("should throw error when running without runner", () => {
		const runnable = new RunnableStructa<{}, null, never>("no-runner", {});

		assert.throws(() => runnable.run(null), {
			name: "Error",
			message:
				'RunnableStructa "no-runner" has no runner configured. Use withRunner() to add one.',
		});
	});

	it("should create via constructor", () => {
		const runnable = new RunnableStructa<{}, number, number>(
			"factory",
			{ count: 0 },
			(input, state) => input + 1
		);

		const result = runnable.run(5);
		assert.strictEqual(result, 6);
	});
});
