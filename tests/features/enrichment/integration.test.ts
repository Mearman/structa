import assert from "node:assert";
import { describe, it } from "node:test";
import {
	cachingCapability,
	loggingCapability,
	validationCapability,
} from "../../../src/example-capabilities";
import {
	RunnableStructa,
	Structa,
	capabilityRegistry,
	enrichedStructa,
} from "../../../src/index";

describe("Enrichment Integration", () => {
	describe("Integration with Structa patterns", () => {
		it("should work with fluent pattern", () => {
			const structa = new Structa("test", { value: 5, name: "world" });
			const enriched = enrichedStructa(structa).enrich(loggingCapability);
			const proxy = enriched.createProxy() as any;

			// Use set method (mutable)
			proxy.set("value", 10);

			assert.strictEqual(proxy.state.value, 10);
			assert.strictEqual(typeof proxy.log, "function");
		});

		it("should work with builder pattern", () => {
			const structa = new Structa("test", { value: 5, name: "world" });
			const enriched =
				enrichedStructa(structa).enrich(validationCapability);
			const proxy = enriched.createProxy() as any;

			// Use builder pattern
			const built = proxy.builder.with({ value: 15 }).build();

			assert.strictEqual(built.value, 15);
			assert.strictEqual(typeof proxy.validate, "function");
		});

		it("should work with factory pattern", () => {
			const structa = new Structa("test", { value: 5, name: "world" });
			const enriched = enrichedStructa(structa).enrich(cachingCapability);
			const proxy = enriched.createProxy() as any;

			// Use factory pattern
			const cloned = proxy.factory.clone({ value: 20 });

			assert.strictEqual(cloned.state.value, 20);
			assert.strictEqual(typeof proxy.set, "function");
		});

		it("should work with declarative pattern", () => {
			const structa = new Structa("test", { value: 5, name: "world" });
			const enriched = enrichedStructa(structa).enrich(loggingCapability);
			const proxy = enriched.createProxy() as any;

			// Use declarative pattern
			const declarative = proxy.declarative();
			const json = declarative.toJSON();

			assert.strictEqual(json.value, 5);
			assert.strictEqual(json.name, "world");
			assert.strictEqual(typeof proxy.log, "function");
		});

		it("should work with immutable operations", () => {
			const structa = new Structa("test", { value: 5, name: "world" });
			const enriched = enrichedStructa(structa).enrich(loggingCapability);
			const proxy = enriched.createProxy() as any;

			// Make immutable and modify
			const immutable = proxy.asImmutable();
			const modified = immutable.set("value", 25);

			assert.strictEqual(proxy.state.value, 5); // Original unchanged
			assert.strictEqual(modified.state.value, 25);
			assert.strictEqual(typeof proxy.log, "function");
			assert.strictEqual(typeof modified.log, "function");
		});

		it("should work with produce pattern", () => {
			const structa = new Structa("test", { value: 5, name: "world" });
			const enriched =
				enrichedStructa(structa).enrich(validationCapability);
			const proxy = enriched.createProxy() as any;

			// Use produce pattern
			const produced = proxy.produce((draft: any) => {
				draft.set("value", 30);
			});

			assert.strictEqual(proxy.state.value, 5); // Original unchanged
			assert.strictEqual(produced.state.value, 30);
			assert.strictEqual(typeof proxy.validate, "function");
		});
	});

	describe("Integration with RunnableStructa", () => {
		it("should enrich RunnableStructa instances", () => {
			const runnable = new RunnableStructa(
				"runnable",
				{ value: 5 },
				(input: number) => input * 2
			);

			const enriched =
				enrichedStructa(runnable).enrich(loggingCapability);
			const proxy = enriched.createProxy() as any;

			// Should have both runner and logging capabilities
			const result = proxy.run(10);
			assert.strictEqual(result, 20);
			assert.strictEqual(typeof proxy.log, "function");
		});

		it("should work with pipeline composition", async () => {
			const step1 = new RunnableStructa(
				"step1",
				{ multiplier: 2 },
				(input: number) => input * 2
			);

			const step2 = new RunnableStructa(
				"step2",
				{ adder: 10 },
				(input: number) => input + 10
			);

			// Enrich both steps
			const enrichedStep1 =
				enrichedStructa(step1).enrich(loggingCapability);
			const enrichedStep2 =
				enrichedStructa(step2).enrich(validationCapability);

			const proxy1 = enrichedStep1.createProxy() as any;
			const proxy2 = enrichedStep2.createProxy() as any;

			// Create pipeline
			const pipeline = proxy1.pipeWithErrorHandling(proxy2);

			const result = await pipeline.run(5);
			assert.strictEqual(result, 20); // (5 * 2) + 10

			// Both capabilities should be available
			assert.strictEqual(typeof proxy1.log, "function");
			assert.strictEqual(typeof proxy2.validate, "function");
		});

		it("should work with retry functionality", async () => {
			let attempts = 0;
			const failingRunnable = new RunnableStructa(
				"failing",
				{ value: 1 },
				() => {
					attempts++;
					if (attempts < 3) throw new Error("Temporary failure");
					return "success";
				}
			);

			const enriched =
				enrichedStructa(failingRunnable).enrich(cachingCapability);
			const proxy = enriched.createProxy() as any;

			// Add retry
			const withRetry = proxy.withRetry(3, 1);

			const result = await withRetry.run();
			assert.strictEqual(result, "success");
			assert.strictEqual(attempts, 3);
			assert.strictEqual(typeof proxy.set, "function");
		});

		it("should work with timeout functionality", async () => {
			const slowRunnable = new RunnableStructa(
				"slow",
				{ delay: 100 },
				async () => {
					await new Promise((resolve) => setTimeout(resolve, 50));
					return "done";
				}
			);

			const enriched =
				enrichedStructa(slowRunnable).enrich(loggingCapability);
			const proxy = enriched.createProxy() as any;

			// Add timeout
			const withTimeout = proxy.withTimeout(100);

			const result = await withTimeout.run();
			assert.strictEqual(result, "done");
			assert.strictEqual(typeof proxy.log, "function");
		});
	});

	describe("Integration with Capability Registry", () => {
		it("should auto-enrich using registry", () => {
			// Register capabilities
			capabilityRegistry.register({
				name: "auto-logging",
				capability: loggingCapability,
				dependencies: [],
				autoApplyCondition: (instance) => instance.kind === "auto-test",
			});

			capabilityRegistry.register({
				name: "auto-validation",
				capability: validationCapability,
				dependencies: [],
				autoApplyCondition: (instance) => instance.kind === "auto-test",
			});

			const structa = new Structa("auto-test", { value: 42 });
			const autoEnriched = structa.autoEnrich();
			const proxy = autoEnriched.createProxy() as any;

			// Should have both capabilities
			assert.strictEqual(typeof proxy.log, "function");
			assert.strictEqual(typeof proxy.validate, "function");
			assert.strictEqual(proxy.state.value, 42);
		});

		it("should manually enrich with registry", () => {
			// Register capabilities
			capabilityRegistry.register({
				name: "manual-logging",
				capability: loggingCapability,
				dependencies: [],
			});

			capabilityRegistry.register({
				name: "manual-caching",
				capability: cachingCapability,
				dependencies: [],
			});

			const structa = new Structa("manual-test", { value: 100 });
			const manuallyEnriched = capabilityRegistry.enrichWith(structa, [
				"manual-logging",
				"manual-caching",
			]);
			const proxy = manuallyEnriched.createProxy() as any;

			// Should have both capabilities
			assert.strictEqual(typeof proxy.log, "function");
			assert.strictEqual(typeof proxy.set, "function");
			assert.strictEqual(proxy.state.value, 100);
		});

		it("should handle dependency resolution in registry enrichment", () => {
			// Register base capability
			capabilityRegistry.register({
				name: "base-dep",
				capability: {
					apply: () => ({ baseValue: () => 42 }),
				},
				dependencies: [],
			});

			// Register dependent capability
			capabilityRegistry.register({
				name: "dependent-dep",
				capability: {
					apply: (instance: any) => ({
						dependentValue: () => instance.baseValue() * 2,
					}),
				},
				dependencies: ["base-dep"],
			});

			const structa = new Structa("dep-test", { value: 1 });
			const enriched = capabilityRegistry.enrichWith(structa, [
				"dependent-dep",
				"base-dep",
			]);
			const proxy = enriched.createProxy() as any;

			assert.strictEqual(proxy.baseValue(), 42);
			assert.strictEqual(proxy.dependentValue(), 84);
		});
	});

	describe("Complex integration scenarios", () => {
		it("should handle multiple capabilities with complex interactions", () => {
			interface CalculatorCapability {
				calculate(): number;
			}

			interface FormatterCapability {
				format(): string;
			}

			class CalculatorCapabilityImpl {
				readonly name = "calculator";

				apply(instance: any): CalculatorCapability {
					return {
						calculate: () => {
							const value = instance.state.value;
							const cached = instance.get("calculated");
							if (cached !== undefined) return cached;

							const result = value * 2 + 10;
							instance.set("calculated", result, 5000); // Cache for 5 seconds
							return result;
						},
					};
				}
			}

			class FormatterCapabilityImpl {
				readonly name = "formatter";

				apply(instance: any): FormatterCapability {
					return {
						format: () => {
							const calc = instance.calculate();
							return `Result: ${calc}`;
						},
					};
				}
			}

			const structa = new Structa("complex", { value: 5 });
			const enriched = enrichedStructa(structa)
				.enrich(cachingCapability)
				.enrich(new CalculatorCapabilityImpl())
				.enrich(new FormatterCapabilityImpl(), "formatter", [
					"calculator",
				]);

			const proxy = enriched.createProxy() as any;

			// Test caching integration
			assert.strictEqual(proxy.calculate(), 20); // 5 * 2 + 10
			assert(proxy.has("calculated"));

			// Test dependent capability
			assert.strictEqual(proxy.format(), "Result: 20");

			// Test caching retrieval
			assert.strictEqual(proxy.get("calculated"), 20);
		});

		it("should work with state transformations and capabilities", () => {
			const structa = new Structa("transform", {
				items: [1, 2, 3],
				multiplier: 2,
			});

			interface ArrayCapability {
				sum(): number;
				transformed(): number[];
			}

			class ArrayCapabilityImpl {
				readonly name = "array";

				apply(instance: any): ArrayCapability {
					return {
						sum: () =>
							instance.state.items.reduce(
								(a: number, b: number) => a + b,
								0
							),
						transformed: () =>
							instance.state.items.map(
								(x: number) => x * instance.state.multiplier
							),
					};
				}
			}

			const enriched = enrichedStructa(structa)
				.enrich(loggingCapability)
				.enrich(new ArrayCapabilityImpl());

			const proxy = enriched.createProxy() as any;

			assert.strictEqual(proxy.sum(), 6);
			assert.deepStrictEqual(proxy.transformed(), [2, 4, 6]);

			// Test state transformation with capabilities
			const updated = proxy.set("multiplier", 3);
			assert.deepStrictEqual((updated as any).transformed(), [3, 6, 9]);

			// Original should be unchanged
			assert.deepStrictEqual(proxy.transformed(), [2, 4, 6]);
		});

		it("should handle error scenarios gracefully", () => {
			const structa = new Structa("error-test", { value: "invalid" });

			interface ErrorCapability {
				process(): string;
			}

			class ErrorCapabilityImpl {
				readonly name = "error";

				apply(instance: any): ErrorCapability {
					return {
						process: () => {
							const value = instance.state.value;
							if (typeof value !== "number") {
								instance.error("Invalid value type");
								throw new Error("Processing failed");
							}
							return `Processed: ${value}`;
						},
					};
				}
			}

			const enriched = enrichedStructa(structa)
				.enrich(loggingCapability)
				.enrich(new ErrorCapabilityImpl());

			const proxy = enriched.createProxy() as any;

			// Should have logging capability
			assert.strictEqual(typeof proxy.error, "function");

			// Should throw error for invalid input
			assert.throws(() => proxy.process(), {
				message: "Processing failed",
			});
		});
	});
});
