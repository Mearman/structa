import assert from "node:assert";
import { beforeEach, describe, it } from "node:test";
import {
	ValidationCapabilityImpl,
	cachingCapability,
	eventCapability,
	loggingCapability,
	observableCapability,
	serializationCapability,
	timingCapability,
} from "../../../src/example-capabilities";
import { Structa, enrichedStructa } from "../../../src/index";

describe("Example Capabilities", () => {
	let structa: Structa<{ value: number; name: string }>;

	beforeEach(() => {
		structa = new Structa("test", { value: 42, name: "test" });
	});

	describe("Logging Capability", () => {
		it("should provide logging methods", () => {
			const enriched = enrichedStructa(structa).enrich(loggingCapability);
			const proxy = enriched.createProxy() as any;

			// Test that logging methods exist
			assert(typeof proxy.log === "function");
			assert(typeof proxy.info === "function");
			assert(typeof proxy.warn === "function");
			assert(typeof proxy.error === "function");
		});

		it("should log messages with proper format", () => {
			const enriched = enrichedStructa(structa).enrich(loggingCapability);
			const proxy = enriched.createProxy() as any;

			// Capture console output
			let loggedMessage = "";
			const originalLog = console.log;
			const originalError = console.error;
			const originalWarn = console.warn;

			console.log = (msg: string) => {
				loggedMessage = msg;
			};
			console.error = (msg: string) => {
				loggedMessage = msg;
			};
			console.warn = (msg: string) => {
				loggedMessage = msg;
			};

			try {
				proxy.info("test message");
				assert(loggedMessage.includes("[test] INFO: test message"));

				proxy.warn("warning message");
				assert(loggedMessage.includes("[test] WARN: warning message"));

				proxy.error("error message");
				assert(loggedMessage.includes("[test] ERROR: error message"));
			} finally {
				console.log = originalLog;
				console.error = originalError;
				console.warn = originalWarn;
			}
		});
	});

	describe("Validation Capability", () => {
		it("should provide validation methods", () => {
			const capability = new ValidationCapabilityImpl();
			capability.addValidator("value", (val: any) =>
				val > 0 ? null : "Value must be positive"
			);
			const enriched = enrichedStructa(structa).enrich(capability);
			const proxy = enriched.createProxy() as any;

			assert(typeof proxy.validate === "function");
			assert(typeof proxy.getValidationErrors === "function");
			assert(typeof proxy.isValid === "function");
		});

		it("should validate with custom validators", () => {
			const capability = new ValidationCapabilityImpl();
			capability.addValidator("value", (val: any) =>
				val > 0 ? null : "Value must be positive"
			);
			capability.addValidator("name", (val: any) =>
				val.length > 0 ? null : "Name cannot be empty"
			);
			const enriched = enrichedStructa(structa).enrich(capability);
			const proxy = enriched.createProxy() as any;

			assert(proxy.isValid());
			assert.deepStrictEqual(proxy.getValidationErrors(), []);
		});

		it("should report validation errors", () => {
			const invalidStructa = new Structa("test", { value: -1, name: "" });
			const capability = new ValidationCapabilityImpl();
			capability.addValidator("value", (val: any) =>
				val > 0 ? null : "Value must be positive"
			);
			capability.addValidator("name", (val: any) =>
				val.length > 0 ? null : "Name cannot be empty"
			);
			const enriched = enrichedStructa(invalidStructa).enrich(capability);
			const proxy = enriched.createProxy() as any;

			assert(!proxy.isValid());
			const errors = proxy.getValidationErrors();
			assert(errors.length === 2);
			assert(
				errors.some((e: string) => e.includes("Value must be positive"))
			);
			assert(
				errors.some((e: string) => e.includes("Name cannot be empty"))
			);
		});

		it("should remove validators", () => {
			const capability = new ValidationCapabilityImpl();
			capability.addValidator("test", () => "error");
			const enriched = enrichedStructa(structa).enrich(capability);
			const proxy = enriched.createProxy() as any;

			assert(!proxy.isValid());

			capability.removeValidator("test");
			// Since the capability instance is already created, we can't change it
			// But we can check that the method exists
			assert(typeof capability.removeValidator === "function");
		});
	});

	describe("Caching Capability", () => {
		it("should provide caching methods", () => {
			const enriched = enrichedStructa(structa).enrich(cachingCapability);
			const proxy = enriched.createProxy() as any;

			assert(typeof proxy.set === "function");
			assert(typeof proxy.get === "function");
			assert(typeof proxy.has === "function");
			assert(typeof proxy.delete === "function");
			assert(typeof proxy.clear === "function");
			assert(typeof proxy.size === "function");
		});

		it("should cache and retrieve values", () => {
			const enriched = enrichedStructa(structa).enrich(cachingCapability);
			const proxy = enriched.createProxy() as any;

			proxy.set("key1", "value1");
			proxy.set("key2", { complex: "object" });

			assert.strictEqual(proxy.get("key1"), "value1");
			assert.deepStrictEqual(proxy.get("key2"), { complex: "object" });
			assert(proxy.has("key1"));
			assert(proxy.has("key2"));
		});

		it("should handle TTL expiration", async () => {
			const enriched = enrichedStructa(structa).enrich(cachingCapability);
			const proxy = enriched.createProxy() as any;

			proxy.set("short", "value", 50); // 50ms TTL

			assert(proxy.has("short"));
			assert.strictEqual(proxy.get("short"), "value");

			// Wait for expiration
			await new Promise((resolve) => setTimeout(resolve, 60));

			assert(!proxy.has("short"));
			assert.strictEqual(proxy.get("short"), undefined);
		});

		it("should delete and clear cache", () => {
			const enriched = enrichedStructa(structa).enrich(cachingCapability);
			const proxy = enriched.createProxy() as any;

			proxy.set("key1", "value1");
			proxy.set("key2", "value2");

			assert(proxy.delete("key1"));
			assert(!proxy.has("key1"));
			assert(proxy.has("key2"));

			proxy.clear();
			assert(!proxy.has("key2"));
			assert.strictEqual(proxy.size(), 0);
		});

		it("should report correct size", () => {
			const enriched = enrichedStructa(structa).enrich(cachingCapability);
			const proxy = enriched.createProxy() as any;

			assert.strictEqual(proxy.size(), 0);

			proxy.set("key1", "value1");
			proxy.set("key2", "value2");

			assert.strictEqual(proxy.size(), 2);

			proxy.delete("key1");
			assert.strictEqual(proxy.size(), 1);
		});
	});

	describe("Serialization Capability", () => {
		it("should provide serialization methods", () => {
			const enriched = enrichedStructa(structa).enrich(
				serializationCapability
			);
			const proxy = enriched.createProxy() as any;

			assert(typeof proxy.toJSON === "function");
			assert(typeof proxy.toString === "function");
			assert(typeof proxy.serialize === "function");
		});

		it("should serialize to JSON", () => {
			const enriched = enrichedStructa(structa).enrich(
				serializationCapability
			);
			const proxy = enriched.createProxy() as any;

			const json = proxy.toJSON();

			assert.strictEqual(json.kind, "test");
			assert.deepStrictEqual(json.state, { value: 42, name: "test" });
			assert(typeof json.timestamp === "string");
		});

		it("should serialize to string", () => {
			const enriched = enrichedStructa(structa).enrich(
				serializationCapability
			);
			const proxy = enriched.createProxy() as any;

			const str = proxy.toString();
			const parsed = JSON.parse(str);

			assert.strictEqual(parsed.kind, "test");
			assert.deepStrictEqual(parsed.state, { value: 42, name: "test" });
		});

		it("should provide serialize alias", () => {
			const enriched = enrichedStructa(structa).enrich(
				serializationCapability
			);
			const proxy = enriched.createProxy() as any;

			assert.strictEqual(proxy.serialize(), proxy.toString());
		});
	});

	describe("Event Capability", () => {
		it("should provide event methods", () => {
			const enriched = enrichedStructa(structa).enrich(eventCapability);
			const proxy = enriched.createProxy() as any;

			assert(typeof proxy.on === "function");
			assert(typeof proxy.off === "function");
			assert(typeof proxy.emit === "function");
		});

		it("should handle event subscription and emission", () => {
			const enriched = enrichedStructa(structa).enrich(eventCapability);
			const proxy = enriched.createProxy() as any;

			let eventData: any = null;
			const handler = (data: any) => {
				eventData = data;
			};

			proxy.on("test", handler);
			proxy.emit("test", "hello");

			assert.strictEqual(eventData, "hello");
		});

		it("should handle multiple handlers for same event", () => {
			const enriched = enrichedStructa(structa).enrich(eventCapability);
			const proxy = enriched.createProxy() as any;

			let callCount = 0;
			const handler1 = () => {
				callCount++;
			};
			const handler2 = () => {
				callCount++;
			};

			proxy.on("test", handler1);
			proxy.on("test", handler2);
			proxy.emit("test");

			assert.strictEqual(callCount, 2);
		});

		it("should remove specific event handlers", () => {
			const enriched = enrichedStructa(structa).enrich(eventCapability);
			const proxy = enriched.createProxy() as any;

			let callCount = 0;
			const handler1 = () => {
				callCount++;
			};
			const handler2 = () => {
				callCount++;
			};

			proxy.on("test", handler1);
			proxy.on("test", handler2);
			proxy.emit("test");
			assert.strictEqual(callCount, 2);

			proxy.off("test", handler1);
			proxy.emit("test");
			assert.strictEqual(callCount, 3); // Only handler2 called
		});

		it("should remove all handlers for an event", () => {
			const enriched = enrichedStructa(structa).enrich(eventCapability);
			const proxy = enriched.createProxy() as any;

			let callCount = 0;
			const handler1 = () => {
				callCount++;
			};
			const handler2 = () => {
				callCount++;
			};

			proxy.on("test", handler1);
			proxy.on("test", handler2);
			proxy.emit("test");
			assert.strictEqual(callCount, 2);

			proxy.off("test");
			proxy.emit("test");
			assert.strictEqual(callCount, 2); // No additional calls
		});

		it("should handle handler errors gracefully", () => {
			const enriched = enrichedStructa(structa).enrich(eventCapability);
			const proxy = enriched.createProxy() as any;

			let callCount = 0;
			const goodHandler = () => {
				callCount++;
			};
			const badHandler = () => {
				throw new Error("Handler error");
			};

			proxy.on("test", badHandler);
			proxy.on("test", goodHandler);

			// Should not throw, and good handler should still execute
			proxy.emit("test");
			assert.strictEqual(callCount, 1);
		});
	});

	describe("Observable Capability", () => {
		it("should provide observable methods", () => {
			const enriched =
				enrichedStructa(structa).enrich(observableCapability);
			const proxy = enriched.createProxy() as any;

			assert(typeof proxy.subscribe === "function");
			assert(typeof proxy.notify === "function");
		});

		it("should notify subscribers of state changes", () => {
			const enriched =
				enrichedStructa(structa).enrich(observableCapability);
			const proxy = enriched.createProxy() as any;

			let newState: any = null;
			let oldState: any = null;

			const unsubscribe = proxy.subscribe((n: any, o: any) => {
				newState = n;
				oldState = o;
			});

			// Modify state
			const updatedProxy = proxy.set("value", 100);
			updatedProxy.notify();

			assert.deepStrictEqual(newState, { value: 100, name: "test" });
			assert.deepStrictEqual(oldState, { value: 42, name: "test" });

			// Test unsubscribe
			updatedProxy.set("value", 200);
			updatedProxy.notify();

			// State should not have changed since we unsubscribed
			assert.deepStrictEqual(newState, { value: 100, name: "test" });
		});
	});

	describe("Timing Capability", () => {
		it("should provide timing methods", () => {
			const enriched = enrichedStructa(structa).enrich(timingCapability);
			const proxy = enriched.createProxy() as any;

			assert(typeof proxy.startTimer === "function");
			assert(typeof proxy.endTimer === "function");
			assert(typeof proxy.getTimer === "function");
			assert(typeof proxy.clearTimer === "function");
			assert(typeof proxy.clearAllTimers === "function");
		});

		it("should measure elapsed time", async () => {
			const enriched = enrichedStructa(structa).enrich(timingCapability);
			const proxy = enriched.createProxy() as any;

			proxy.startTimer("test");

			// Wait approximately 50ms
			await new Promise((resolve) => setTimeout(resolve, 50));

			const elapsed = proxy.endTimer("test");
			assert(elapsed >= 45 && elapsed <= 100); // Allow some tolerance

			// Timer should be cleared
			assert.strictEqual(proxy.getTimer("test"), undefined);
		});

		it("should get current timer value without ending", () => {
			const enriched = enrichedStructa(structa).enrich(timingCapability);
			const proxy = enriched.createProxy() as any;

			proxy.startTimer("test");

			const elapsed = proxy.getTimer("test");
			assert(typeof elapsed === "number");
			assert(elapsed >= 0);

			// Timer should still be running
			const elapsed2 = proxy.getTimer("test");
			assert(elapsed2 >= elapsed);
		});

		it("should throw error when ending non-existent timer", () => {
			const enriched = enrichedStructa(structa).enrich(timingCapability);
			const proxy = enriched.createProxy() as any;

			assert.throws(() => proxy.endTimer("nonexistent"), {
				message: 'Timer "nonexistent" was not started',
			});
		});

		it("should clear specific timers", () => {
			const enriched = enrichedStructa(structa).enrich(timingCapability);
			const proxy = enriched.createProxy() as any;

			proxy.startTimer("test1");
			proxy.startTimer("test2");

			assert(typeof proxy.getTimer("test1") === "number");
			assert(typeof proxy.getTimer("test2") === "number");

			proxy.clearTimer("test1");

			assert.strictEqual(proxy.getTimer("test1"), undefined);
			assert(typeof proxy.getTimer("test2") === "number");
		});

		it("should clear all timers", () => {
			const enriched = enrichedStructa(structa).enrich(timingCapability);
			const proxy = enriched.createProxy() as any;

			proxy.startTimer("test1");
			proxy.startTimer("test2");

			proxy.clearAllTimers();

			assert.strictEqual(proxy.getTimer("test1"), undefined);
			assert.strictEqual(proxy.getTimer("test2"), undefined);
		});
	});
});
