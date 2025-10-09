import assert from "node:assert";
import { describe, it } from "node:test";
import {
	enrichedStructa,
	hasCapabilities,
	Structa
} from "../../../src/index";
import { graphCapability, treeCapability, runnableCapability } from "../../../src/example-capabilities";

describe("Type Safety", () => {
	interface TestState {
		value: number;
		name: string;
	}

	interface MathCapability {
		add(x: number): number;
		multiply(x: number): number;
	}

	interface StringCapability {
		upper(): string;
		lower(): string;
	}

	class MathCapabilityImpl {
		readonly name = "math";

		apply(instance: any): MathCapability {
			return {
				add: (x: number) =>
					(instance as Structa<TestState>).state.value + x,
				multiply: (x: number) =>
					(instance as Structa<TestState>).state.value * x,
			};
		}
	}

	class StringCapabilityImpl {
		readonly name = "string";

		apply(instance: any): StringCapability {
			return {
				upper: () =>
					(instance as Structa<TestState>).state.name.toUpperCase(),
				lower: () =>
					(instance as Structa<TestState>).state.name.toLowerCase(),
			};
		}
	}

	it("should maintain type safety with single enrichment", () => {
		const structa = new Structa("test", { value: 5, name: "hello" });
		const enriched = enrichedStructa(structa).enrich(
			new MathCapabilityImpl()
		);

		// Type should be inferred correctly
		const proxy = enriched.createProxy();

		// Original properties should be accessible
		assert.strictEqual(proxy.state.value, 5);
		assert.strictEqual(proxy.kind, "test");

		// Capability methods should be available (cast needed for runtime check)
		assert.strictEqual((proxy as any).add(3), 8);
		assert.strictEqual((proxy as any).multiply(2), 10);
	});

	it("should maintain type safety with multiple enrichments", () => {
		const structa = new Structa("test", { value: 5, name: "hello" });
		const enriched = enrichedStructa(structa)
			.enrich(new MathCapabilityImpl())
			.enrich(new StringCapabilityImpl());

		const proxy = enriched.createProxy();

		// All capabilities should be available
		assert.strictEqual((proxy as any).add(3), 8);
		assert.strictEqual((proxy as any).multiply(2), 10);
		assert.strictEqual((proxy as any).upper(), "HELLO");
		assert.strictEqual((proxy as any).lower(), "hello");
	});

	it("should support method delegation through proxy", () => {
		const structa = new Structa("test", { value: 5, name: "hello" });
		const enriched = enrichedStructa(structa).enrich(
			new MathCapabilityImpl()
		);
		const proxy = enriched.createProxy();

		// Test that methods can be called and return correct types
		const result1 = (proxy as any).add(10);
		const result2 = (proxy as any).multiply(3);

		assert.strictEqual(typeof result1, "number");
		assert.strictEqual(typeof result2, "number");
		assert.strictEqual(result1, 15);
		assert.strictEqual(result2, 15);
	});

	it("should handle property access through proxy", () => {
		const structa = new Structa("test", { value: 5, name: "hello" });
		const enriched = enrichedStructa(structa).enrich(
			new MathCapabilityImpl()
		);
		const proxy = enriched.createProxy();

		// Test 'in' operator
		assert("add" in proxy);
		assert("multiply" in proxy);
		assert("state" in proxy);
		assert("kind" in proxy);

		// Test hasOwnProperty
		assert(proxy.hasOwnProperty("add"));
		assert(proxy.hasOwnProperty("multiply"));
		assert(proxy.hasOwnProperty("state"));
		assert(proxy.hasOwnProperty("kind"));
	});

	it("should support Object.keys enumeration", () => {
		const structa = new Structa("test", { value: 5, name: "hello" });
		const enriched = enrichedStructa(structa).enrich(
			new MathCapabilityImpl()
		);
		const proxy = enriched.createProxy();

		const keys = Object.keys(proxy);

		assert(keys.includes("add"));
		assert(keys.includes("multiply"));
		assert(keys.includes("kind"));
		assert(keys.includes("set"));
		assert(keys.includes("update"));
	});

	it("should support Object.getOwnPropertyDescriptor", () => {
		const structa = new Structa("test", { value: 5, name: "hello" });
		const enriched = enrichedStructa(structa).enrich(
			new MathCapabilityImpl()
		);
		const proxy = enriched.createProxy();

		const descriptor = Object.getOwnPropertyDescriptor(proxy, "add");
		assert(descriptor);
		assert(typeof descriptor!.value === "function");
	});

	it("should handle function binding correctly", () => {
		const structa = new Structa("test", { value: 5, name: "hello" });
		const enriched = enrichedStructa(structa).enrich(
			new MathCapabilityImpl()
		);
		const proxy = enriched.createProxy();

		// Extract method and call it
		const addMethod = (proxy as any).add;
		assert(typeof addMethod === "function");

		const result = addMethod.call(proxy, 7);
		assert.strictEqual(result, 12);
	});

	it("should support hasCapabilities type guard", () => {
		const structa = new Structa("test", { value: 5, name: "hello" });
		const enriched = enrichedStructa(structa).enrich(
			new MathCapabilityImpl()
		);
		const proxy = enriched.createProxy();

		// Test type guard (though it will always pass at runtime due to proxy)
		assert(hasCapabilities(proxy, ["add", "multiply"]));

		// Test with non-existent capability
		assert(!hasCapabilities(proxy, ["nonexistent"]));
	});

	it("should maintain immutability when using structa methods", () => {
		const structa = new Structa("test", { value: 5, name: "hello" });
		const enriched = enrichedStructa(structa).enrich(
			new MathCapabilityImpl()
		);
		const proxy = enriched.createProxy();

		// Using set should return a new proxy
		const updated = proxy.set("value", 10);

		// Original should be unchanged
		assert.strictEqual((proxy as any).add(0), 5);
		assert.strictEqual((updated as any).add(0), 10);
	});

	it("should handle complex state types", () => {
		interface ComplexState {
			user: {
				name: string;
				age: number;
			};
			settings: {
				theme: string;
				notifications: boolean;
			};
		}

		interface UserCapability {
			getUserName(): string;
			getUserAge(): number;
		}

		class UserCapabilityImpl {
			readonly name = "user";

			apply(instance: any): UserCapability {
				const state = instance.state as ComplexState;
				return {
					getUserName: () => state.user.name,
					getUserAge: () => state.user.age,
				};
			}
		}

		const complexStructa = new Structa("complex", {
			user: { name: "Alice", age: 30 },
			settings: { theme: "dark", notifications: true },
		});

		const enriched = enrichedStructa(complexStructa).enrich(
			new UserCapabilityImpl()
		);
		const proxy = enriched.createProxy();

		assert.strictEqual((proxy as any).getUserName(), "Alice");
		assert.strictEqual((proxy as any).getUserAge(), 30);
		assert.deepStrictEqual(proxy.state.user, { name: "Alice", age: 30 });
	});

	it("should handle enrichment with dependencies and type inference", () => {
		interface BaseCapability {
			getValue(): number;
		}

		interface DependentCapability {
			getValueDoubled(): number;
		}

		class BaseCapabilityImpl {
			readonly name = "base";

			apply(instance: any): BaseCapability {
				return {
					getValue: () =>
						(instance as Structa<TestState>).state.value,
				};
			}
		}

		class DependentCapabilityImpl {
			readonly name = "dependent";

			apply(instance: any): DependentCapability {
				return {
					getValueDoubled: () => (instance as any).getValue() * 2,
				};
			}
		}

		const structa = new Structa("test", { value: 5, name: "hello" });
		const enriched = enrichedStructa(structa)
			.enrich(new BaseCapabilityImpl())
			.enrich(new DependentCapabilityImpl(), "dependent", ["base"]);

		const proxy = enriched.createProxy();

		assert.strictEqual((proxy as any).getValue(), 5);
		assert.strictEqual((proxy as any).getValueDoubled(), 10);
	});

	it("should validate improved type safety for capability implementations", () => {
		// Test that GraphState type is properly defined
		const graphStructa = new Structa("graph", {
			nodes: ["A", "B", "C"],
			edges: [
				["A", "B", "edge1"],
				["B", "C", "edge2"]
			] as Array<[string, string, string]>
		});

		const enriched = enrichedStructa(graphStructa).enrich(graphCapability);
		const proxy = enriched.createProxy();

		// Test graph operations work without type errors
		assert.strictEqual((proxy as any).addNode("D"), undefined);
		assert((proxy as any).hasEdge("A", "B"));
		assert.strictEqual((proxy as any).getNeighbors("A").length, 1);

		// Test TreeState type
		const treeStructa = new Structa("tree", {
			data: "root",
			children: [
				{
					data: "child1",
					children: []
				}
			]
		});

		const treeEnriched = enrichedStructa(treeStructa).enrich(treeCapability);
		const treeProxy = treeEnriched.createProxy();

		// Test tree operations work without type errors
		assert.strictEqual((treeProxy as any).get([]), "root");
		assert.strictEqual((treeProxy as any).depth(), 2);
		assert.strictEqual((treeProxy as any).size(), 2);

		// Test Runnable capability
		const runnableStructa = new Structa("runnable", { counter: 0 });
		const runnableEnriched = enrichedStructa(runnableStructa).enrich(runnableCapability);
		const runnableProxy = runnableEnriched.createProxy();

		// Configure the runner
		(runnableProxy as any).withRunner((input: number, state: any) => {
			(runnableProxy as any).update((s: any) => {
				s.counter += input;
			});
			return (runnableProxy as any).state.counter;
		});

		// Test runnable operations work
		assert.strictEqual((runnableProxy as any).run(5), 5);
		assert.strictEqual((runnableProxy as any).run(3), 8);
	});
});
