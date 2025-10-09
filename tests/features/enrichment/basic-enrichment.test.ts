import assert from "node:assert";
import { describe, it } from "node:test";
import { EnrichedStructa, enrichedStructa, Structa } from "../../../src/index";

describe("Basic Enrichment", () => {
	interface TestState {
		value: number;
		name: string;
	}

	interface TestCapability {
		double(): number;
		greet(): string;
	}

	class TestCapabilityImpl {
		readonly name = "test";

		apply(instance: any): TestCapability {
			return {
				double: () => (instance as Structa<TestState>).state.value * 2,
				greet: () =>
					`Hello, ${(instance as Structa<TestState>).state.name}!`,
			};
		}
	}

	it("should create an enriched structa instance", () => {
		const structa = new Structa("test", { value: 5, name: "world" });
		const enriched = enrichedStructa(structa);

		assert(enriched instanceof EnrichedStructa);
	});

	it("should enrich with a capability", () => {
		const structa = new Structa("test", { value: 5, name: "world" });
		const enriched = enrichedStructa(structa).enrich(
			new TestCapabilityImpl()
		);
		const proxy = enriched.createProxy() as any;

		assert.strictEqual(proxy.double(), 10);
		assert.strictEqual(proxy.greet(), "Hello, world!");
	});

	it("should maintain access to original structa methods", () => {
		const structa = new Structa("test", { value: 5, name: "world" });
		const enriched = enrichedStructa(structa).enrich(
			new TestCapabilityImpl()
		);
		const proxy = enriched.createProxy();

		// Original methods should still work
		assert.strictEqual(proxy.state.value, 5);
		assert.strictEqual(proxy.state.name, "world");
		assert.strictEqual(proxy.kind, "test");

		// Fluent methods should work
		const updated = proxy.set("value", 10);
		assert.strictEqual(updated.state.value, 10);
	});

	it("should support multiple enrichments", () => {
		interface SecondCapability {
			triple(): number;
		}

		class SecondCapabilityImpl {
			readonly name = "second";

			apply(instance: any): SecondCapability {
				return {
					triple: () =>
						(instance as Structa<TestState>).state.value * 3,
				};
			}
		}

		const structa = new Structa("test", { value: 5, name: "world" });
		const enriched = enrichedStructa(structa)
			.enrich(new TestCapabilityImpl())
			.enrich(new SecondCapabilityImpl());

		const proxy = enriched.createProxy() as any;

		assert.strictEqual(proxy.double(), 10);
		assert.strictEqual(proxy.greet(), "Hello, world!");
		assert.strictEqual(proxy.triple(), 15);
	});

	it("should support enrichment with dependencies", () => {
		interface DependentCapability {
			combined(): string;
		}

		class DependentCapabilityImpl {
			readonly name = "dependent";

			apply(instance: any): DependentCapability {
				return {
					combined: () =>
						`${instance.greet()} Value is ${instance.double()}.`,
				};
			}
		}

		const structa = new Structa("test", { value: 5, name: "world" });
		const enriched = enrichedStructa(structa)
			.enrich(new TestCapabilityImpl())
			.enrich(new DependentCapabilityImpl(), "dependent", ["test"]);

		const proxy = enriched.createProxy() as any;

		assert.strictEqual(proxy.combined(), "Hello, world! Value is 10.");
	});

	it("should create proxy that delegates to capabilities", () => {
		const structa = new Structa("test", { value: 5, name: "world" });
		const enriched = enrichedStructa(structa).enrich(
			new TestCapabilityImpl()
		);
		const proxy = enriched.createProxy();

		// Test that proxy has capability methods
		assert("double" in proxy);
		assert("greet" in proxy);
		assert(typeof proxy.double === "function");
		assert(typeof proxy.greet === "function");
	});

	it("should handle property access correctly", () => {
		const structa = new Structa("test", { value: 5, name: "world" });
		const enriched = enrichedStructa(structa).enrich(
			new TestCapabilityImpl()
		);
		const proxy = enriched.createProxy();

		// Test has trap
		assert("double" in proxy);
		assert("greet" in proxy);
		assert("state" in proxy);
		assert("kind" in proxy);

		// Test that capability methods are accessible
		assert(typeof (proxy as any).double === "function");
		assert(typeof (proxy as any).greet === "function");
	});

	it("should support enrichment with custom names", () => {
		const structa = new Structa("test", { value: 5, name: "world" });
		const enriched = enrichedStructa(structa).enrich(
			new TestCapabilityImpl(),
			"customName"
		);

		const proxy = enriched.createProxy() as any;

		assert.strictEqual(proxy.double(), 10);
		assert.strictEqual(proxy.greet(), "Hello, world!");
	});

	it("should handle enrichment without explicit name", () => {
		class UnnamedCapability {
			apply(instance: any) {
				return {
					unnamed: () => "unnamed method",
				};
			}
		}

		const structa = new Structa("test", { value: 5, name: "world" });
		const enriched = enrichedStructa(structa).enrich(
			new UnnamedCapability()
		);

		const proxy = enriched.createProxy() as any;

		assert.strictEqual(proxy.unnamed(), "unnamed method");
	});
});
