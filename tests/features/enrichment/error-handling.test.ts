import assert from "node:assert";
import { afterEach, beforeEach, describe, it } from "node:test";
import {
	capabilityRegistry,
	enrichedStructa,
	Structa
} from "../../../src/index";

describe("Error Handling and Edge Cases", () => {
	let registry: typeof capabilityRegistry;

	beforeEach(() => {
		registry = capabilityRegistry;
		registry.clear();
	});

	afterEach(() => {
		registry.clear();
	});

	describe("Circular dependency detection", () => {
		it("should detect circular dependencies in enrich method", () => {
			interface CircularCapability {
				method(): string;
			}

			class CircularCapabilityA {
				readonly name = "circular-a";

				apply(instance: any): CircularCapability {
					return {
						method: () => "a",
					};
				}
			}

			class CircularCapabilityB {
				readonly name = "circular-b";

				apply(instance: any): CircularCapability {
					return {
						method: () => "b",
					};
				}
			}

			const structa = new Structa("test", { value: 1 });
			const enriched = enrichedStructa(structa);

			// This should work
			enriched.enrich(new CircularCapabilityA());

			// This should fail due to circular dependency
			assert.throws(
				() => {
					enriched.enrich(new CircularCapabilityB(), "circular-b", [
						"circular-a",
						"circular-b",
					]);
				},
				{
					message:
						'Circular dependency detected for capability "circular-b"',
				}
			);
		});

		it("should detect circular dependencies in registry enrichment", () => {
			const capA = {
				name: "registry-a",
				capability: { apply: () => ({ method: () => "a" }) },
				dependencies: ["registry-b"],
			};

			const capB = {
				name: "registry-b",
				capability: { apply: () => ({ method: () => "b" }) },
				dependencies: ["registry-a"],
			};

			registry.register(capA);
			registry.register(capB);

			const structa = new Structa("test", { value: 1 });

			assert.throws(
				() =>
					registry.enrichWith(structa, ["registry-a", "registry-b"]),
				{
					message:
						"Circular dependency detected in capabilities: registry-a, registry-b",
				}
			);
		});
	});

	describe("Capability resolution failures", () => {
		it("should handle capability application errors gracefully", () => {
			class FailingCapability {
				readonly name = "failing";

				apply(instance: any) {
					throw new Error("Capability application failed");
				}
			}

			const structa = new Structa("test", { value: 1 });
			const enriched = enrichedStructa(structa).enrich(
				new FailingCapability()
			);
			const proxy = enriched.createProxy() as any;

			// The capability should not be available due to failure
			assert.strictEqual(proxy.failing, undefined);
		});

		it("should handle missing dependencies in capability resolution", () => {
			interface DependentCapability {
				dependentMethod(): string;
			}

			class DependentCapabilityImpl {
				readonly name = "dependent";

				apply(instance: any): DependentCapability {
					return {
						dependentMethod: () => "dependent",
					};
				}
			}

			const structa = new Structa("test", { value: 1 });
			const enriched = enrichedStructa(structa);

			// Try to enrich with missing dependency
			assert.throws(
				() => {
					enriched.enrich(
						new DependentCapabilityImpl(),
						"dependent",
						["missing-dependency"]
					);
				},
				{
					message: 'Capability "missing-dependency" not found',
				}
			);
		});
	});

	describe("Registry error handling", () => {
		it("should handle duplicate capability registration", () => {
			const capability = {
				name: "duplicate",
				capability: { apply: () => ({}) },
				dependencies: [],
			};

			registry.register(capability);

			assert.throws(() => registry.register(capability), {
				message: 'Capability "duplicate" is already registered',
			});
		});

		it("should handle non-existent capabilities in enrichWith", () => {
			const structa = new Structa("test", { value: 1 });

			assert.throws(
				() => registry.enrichWith(structa, ["non-existent"]),
				{
					message: "Capabilities not found: non-existent",
				}
			);
		});

		it("should handle multiple non-existent capabilities", () => {
			const structa = new Structa("test", { value: 1 });

			assert.throws(
				() => registry.enrichWith(structa, ["missing1", "missing2"]),
				{
					message: "Capabilities not found: missing1, missing2",
				}
			);
		});
	});

	describe("Proxy edge cases", () => {
		it("should handle symbol properties correctly", () => {
			const structa = new Structa("test", { value: 1 });
			const enriched = enrichedStructa(structa);
			const proxy = enriched.createProxy();

			const symbol = Symbol("test");
			assert.strictEqual(proxy[symbol], undefined);
		});

		it("should handle non-existent properties", () => {
			const structa = new Structa("test", { value: 1 });
			const enriched = enrichedStructa(structa);
			const proxy = enriched.createProxy() as any;

			assert.strictEqual(proxy.nonExistentProperty, undefined);
		});

		it("should handle property enumeration correctly", () => {
			interface TestCapability {
				testMethod(): string;
			}

			class TestCapabilityImpl {
				readonly name = "test";

				apply(instance: any): TestCapability {
					return {
						testMethod: () => "test",
					};
				}
			}

			const structa = new Structa("test", {
				value: 1,
				existingProp: "existing",
			});
			const enriched = enrichedStructa(structa).enrich(
				new TestCapabilityImpl()
			);
			const proxy = enriched.createProxy() as any;

			const keys = Object.keys(proxy);
			assert(keys.includes("testMethod"));
			assert(keys.includes("kind"));
		});

		it("should handle property descriptors correctly", () => {
			const structa = new Structa("test", { value: 1 });
			const enriched = enrichedStructa(structa);
			const proxy = enriched.createProxy();

			const descriptor = Object.getOwnPropertyDescriptor(proxy, "kind");
			assert(descriptor);
			assert(descriptor!.enumerable);
			assert(descriptor!.configurable);
		});
	});

	describe("Type safety edge cases", () => {
		it("should handle complex generic types", () => {
			interface ComplexState {
				data: Map<string, number>;
				config: {
					enabled: boolean;
					options: string[];
				};
			}

			interface ComplexCapability<T = any> {
				process(input: T): T;
			}

			class ComplexCapabilityImpl {
				readonly name = "complex";

				apply(instance: any): ComplexCapability {
					return {
						process: (input: any) => input,
					};
				}
			}

			const complexStructa = new Structa("complex", {
				data: new Map([["key", 42]]),
				config: {
					enabled: true,
					options: ["opt1", "opt2"],
				},
			});

			const enriched = enrichedStructa(complexStructa).enrich(
				new ComplexCapabilityImpl()
			);
			const proxy = enriched.createProxy() as any;

			assert.strictEqual(typeof proxy.process, "function");
			assert.deepStrictEqual(proxy.state.data, new Map([["key", 42]]));
		});

		it("should handle capabilities with different return types", () => {
			interface MixedCapability {
				getString(): string;
				getNumber(): number;
				getBoolean(): boolean;
			}

			class MixedCapabilityImpl {
				readonly name = "mixed";

				apply(instance: any): MixedCapability {
					return {
						getString: () => "string",
						getNumber: () => 42,
						getBoolean: () => true,
					};
				}
			}

			const structa = new Structa("mixed", { value: "test" });
			const enriched = enrichedStructa(structa).enrich(
				new MixedCapabilityImpl()
			);
			const proxy = enriched.createProxy() as any;

			assert.strictEqual(proxy.getString(), "string");
			assert.strictEqual(proxy.getNumber(), 42);
			assert.strictEqual(proxy.getBoolean(), true);
		});
	});

	describe("Performance and memory edge cases", () => {
		it("should handle many capabilities efficiently", () => {
			const structa = new Structa("performance", { value: 1 });

			// Create many capabilities
			const capabilities = Array.from({ length: 100 }, (_, i) => {
				class ManyCapability {
					readonly name = `cap-${i}`;

					apply(instance: any) {
						return {
							[`method${i}`]: () => i,
						};
					}
				}
				return new ManyCapability();
			});

			let enriched = enrichedStructa(structa);
			capabilities.forEach((cap) => {
				enriched = enriched.enrich(cap);
			});

			const proxy = enriched.createProxy() as any;

			// Should be able to access all methods
			assert.strictEqual(proxy.method0(), 0);
			assert.strictEqual(proxy.method99(), 99);
		});

		it("should handle deep capability dependency chains", () => {
			const structa = new Structa("deep", { value: 1 });

			// Create a chain of dependencies
			const capabilities: any[] = [];
			for (let i = 0; i < 10; i++) {
				const ChainCapability = class {
					readonly name = `chain-${i}`;

					apply(instance: any) {
						return {
							[`chainMethod${i}`]: () => {
								if (i === 0) return "start";
								const prevMethod = `chainMethod${i - 1}`;
								return (
									(instance as any)[prevMethod]() + `-${i}`
								);
							},
						};
					}
				};
				capabilities.push(new ChainCapability());
			}

			let enriched = enrichedStructa(structa);
			capabilities.forEach((cap, i) => {
				const deps = i > 0 ? [`chain-${i - 1}`] : [];
				enriched = enriched.enrich(cap, `chain-${i}`, deps);
			});

			const proxy = enriched.createProxy() as any;

			assert.strictEqual(proxy.chainMethod9(), "start-1-2-3-4-5-6-7-8-9");
		});
	});

	describe("Auto-enrichment edge cases", () => {
		it("should handle auto-enrichment with complex conditions", () => {
			const condition1 = {
				name: "conditional1",
				capability: {
					apply: () => ({ method1: () => "conditional1" }),
				},
				dependencies: [],
				autoApplyCondition: (instance: any) =>
					instance.state.value > 10,
			};

			const condition2 = {
				name: "conditional2",
				capability: {
					apply: () => ({ method2: () => "conditional2" }),
				},
				dependencies: [],
				autoApplyCondition: (instance: any) => instance.state.value < 5,
			};

			registry.register(condition1);
			registry.register(condition2);

			const structa1 = new Structa("test", { value: 15 });
			const structa2 = new Structa("test", { value: 3 });

			const enriched1 = structa1.autoEnrich();
			const enriched2 = structa2.autoEnrich();

			const proxy1 = enriched1.createProxy() as any;
			const proxy2 = enriched2.createProxy() as any;

			assert.strictEqual(proxy1.method1(), "conditional1");
			assert.strictEqual(proxy1.method2, undefined);

			assert.strictEqual(proxy2.method2(), "conditional2");
			assert.strictEqual(proxy2.method1, undefined);
		});

		it("should handle auto-enrichment with failing conditions", () => {
			const failingCondition = {
				name: "failing-condition",
				capability: {
					apply: () => {
						throw new Error("Should not be called");
					},
				},
				dependencies: [],
				autoApplyCondition: (instance: any) => {
					throw new Error("Condition evaluation failed");
				},
			};

			registry.register(failingCondition);

			const structa = new Structa("test", { value: 1 });

			// Should not throw, should just skip the capability
			const enriched = structa.autoEnrich();
			const proxy = enriched.createProxy() as any;

			assert.strictEqual(proxy.failing, undefined);
		});
	});

	describe("Integration with Structa lifecycle", () => {
		it("should handle enrichment of cloned instances", () => {
			const original = new Structa("original", { value: 1 });
			const enriched = enrichedStructa(original).enrich({
				name: "test",
				apply: () => ({ testMethod: () => "enriched" }),
			});

			const proxy = enriched.createProxy() as any;

			// Create a new structa with same state
			const cloned = new Structa("cloned", { ...proxy.state });
			const clonedEnriched = enrichedStructa(cloned);
			const clonedProxy = clonedEnriched.createProxy() as any;

			// Clone should not have the enrichment unless we add it
			assert.strictEqual(clonedProxy.testMethod, undefined);

			// But we can enrich the clone
			const clonedEnrichedWithCap = clonedEnriched.enrich({
				name: "test",
				apply: () => ({ testMethod: () => "enriched" }),
			});
			const clonedProxyWithCap =
				clonedEnrichedWithCap.createProxy() as any;
			assert.strictEqual(clonedProxyWithCap.testMethod(), "enriched");
		});

		it("should handle enrichment with serialization", () => {
			const structa = new Structa("serializable", { value: 42 });
			const enriched = enrichedStructa(structa).enrich({
				name: "serialization-test",
				apply: () => ({ enrichedMethod: () => "enriched" }),
			});

			const proxy = enriched.createProxy() as any;

			// Enrichment should not affect serialization
			const serialized = proxy.declarative().toJSON();
			assert.strictEqual(serialized.value, 42);
		});
	});
});
