import assert from "node:assert";
import { afterEach, beforeEach, describe, it } from "node:test";
import {
	CapabilityRegistry,
	Structa
} from "../../../src/index";

describe("Capability Registry", () => {
	let registry: CapabilityRegistry;

	beforeEach(() => {
		registry = CapabilityRegistry.getInstance();
		registry.clear();
	});

	afterEach(() => {
		registry.clear();
	});

	it("should register and retrieve capabilities", () => {
		const capability = {
			name: "test",
			capability: {
				apply: () => ({ test: () => "test" }),
			},
			dependencies: [],
		};

		registry.register(capability);

		assert(registry.has("test"));
		const retrieved = registry.get("test");
		assert.strictEqual(retrieved?.name, "test");
	});

	it("should prevent duplicate registration", () => {
		const capability = {
			name: "test",
			capability: {
				apply: () => ({ test: () => "test" }),
			},
			dependencies: [],
		};

		registry.register(capability);

		assert.throws(() => registry.register(capability), {
			message: 'Capability "test" is already registered',
		});
	});

	it("should unregister capabilities", () => {
		const capability = {
			name: "test",
			capability: {
				apply: () => ({ test: () => "test" }),
			},
			dependencies: [],
		};

		registry.register(capability);
		assert(registry.has("test"));

		const removed = registry.unregister("test");
		assert(removed);
		assert(!registry.has("test"));
	});

	it("should return false when unregistering non-existent capability", () => {
		const removed = registry.unregister("nonexistent");
		assert(!removed);
	});

	it("should list all registered capabilities", () => {
		const cap1 = {
			name: "cap1",
			capability: { apply: () => ({}) },
			dependencies: [],
		};

		const cap2 = {
			name: "cap2",
			capability: { apply: () => ({}) },
			dependencies: [],
		};

		registry.register(cap1);
		registry.register(cap2);

		const list = registry.list();
		assert.strictEqual(list.length, 2);
		assert(list.some((c) => c.name === "cap1"));
		assert(list.some((c) => c.name === "cap2"));
	});

	it("should filter capabilities by names", () => {
		const cap1 = {
			name: "cap1",
			capability: { apply: () => ({}) },
			dependencies: [],
		};

		const cap2 = {
			name: "cap2",
			capability: { apply: () => ({}) },
			dependencies: [],
		};

		registry.register(cap1);
		registry.register(cap2);

		const filtered = registry.list({ names: ["cap1"] });
		assert.strictEqual(filtered.length, 1);
		assert.strictEqual(filtered[0].name, "cap1");
	});

	it("should filter capabilities by tags", () => {
		const cap1 = {
			name: "cap1",
			capability: { apply: () => ({}) },
			dependencies: [],
			tags: ["tag1"],
		};

		const cap2 = {
			name: "cap2",
			capability: { apply: () => ({}) },
			dependencies: [],
			tags: ["tag2"],
		};

		registry.register(cap1);
		registry.register(cap2);

		const filtered = registry.list({ tags: ["tag1"] });
		assert.strictEqual(filtered.length, 1);
		assert.strictEqual(filtered[0].name, "cap1");
	});

	it("should filter auto-apply capabilities", () => {
		const autoCap = {
			name: "auto",
			capability: { apply: () => ({}) },
			dependencies: [],
			autoApplyCondition: () => true,
		};

		const manualCap = {
			name: "manual",
			capability: { apply: () => ({}) },
			dependencies: [],
		};

		registry.register(autoCap);
		registry.register(manualCap);

		const filtered = registry.list({ autoApplyOnly: true });
		assert.strictEqual(filtered.length, 1);
		assert.strictEqual(filtered[0].name, "auto");
	});

	it("should filter capabilities by dependencies", () => {
		const cap1 = {
			name: "cap1",
			capability: { apply: () => ({}) },
			dependencies: [],
		};

		const cap2 = {
			name: "cap2",
			capability: { apply: () => ({}) },
			dependencies: ["cap1"],
		};

		registry.register(cap1);
		registry.register(cap2);

		const filtered = registry.list({ dependsOn: ["cap1"] });
		assert.strictEqual(filtered.length, 1);
		assert.strictEqual(filtered[0].name, "cap2");
	});

	it("should limit results", () => {
		const cap1 = {
			name: "cap1",
			capability: { apply: () => ({}) },
			dependencies: [],
		};

		const cap2 = {
			name: "cap2",
			capability: { apply: () => ({}) },
			dependencies: [],
		};

		const cap3 = {
			name: "cap3",
			capability: { apply: () => ({}) },
			dependencies: [],
		};

		registry.register(cap1);
		registry.register(cap2);
		registry.register(cap3);

		const limited = registry.list({ limit: 2 });
		assert.strictEqual(limited.length, 2);
	});

	it("should discover applicable capabilities", () => {
		const structa = new Structa("test", { value: 1 });

		const applicableCap = {
			name: "applicable",
			capability: { apply: () => ({}) },
			dependencies: [],
			autoApplyCondition: () => true,
		};

		const filteredCap = {
			name: "filtered",
			capability: { apply: () => ({}) },
			dependencies: [],
			autoApplyCondition: () => false,
		};

		registry.register(applicableCap);
		registry.register(filteredCap);

		const discovery = registry.discover(structa, { autoApplyOnly: true });

		assert.strictEqual(discovery.applicable.length, 1);
		assert.strictEqual(discovery.applicable[0].name, "applicable");
		assert.strictEqual(discovery.filtered.length, 1);
		assert.strictEqual(discovery.filtered[0].name, "filtered");
		assert.strictEqual(discovery.blocked.length, 0);
	});

	it("should discover blocked capabilities due to missing dependencies", () => {
		const structa = new Structa("test", { value: 1 });

		const blockedCap = {
			name: "blocked",
			capability: { apply: () => ({}) },
			dependencies: ["missing"],
		};

		registry.register(blockedCap);

		const discovery = registry.discover(structa);

		assert.strictEqual(discovery.applicable.length, 0);
		assert.strictEqual(discovery.blocked.length, 1);
		assert.strictEqual(discovery.blocked[0].capability.name, "blocked");
		assert.deepStrictEqual(discovery.blocked[0].missingDependencies, [
			"missing",
		]);
	});

	it("should auto-enrich structa instances", () => {
		const structa = new Structa("test", { value: 1 });

		const loggingCap = {
			name: "logging",
			capability: {
				apply: () => ({
					log: (msg: string) => `logged: ${msg}`,
				}),
			},
			dependencies: [],
			autoApplyCondition: () => true,
		};

		registry.register(loggingCap);

		const enriched = registry.autoEnrich(structa);
		const proxy = enriched.createProxy() as any;

		assert.strictEqual(proxy.log("test"), "logged: test");
	});

	it("should manually enrich with specific capabilities", () => {
		const structa = new Structa("test", { value: 1 });

		const cap1 = {
			name: "cap1",
			capability: {
				apply: () => ({ method1: () => "cap1" }),
			},
			dependencies: [],
		};

		const cap2 = {
			name: "cap2",
			capability: {
				apply: () => ({ method2: () => "cap2" }),
			},
			dependencies: [],
		};

		registry.register(cap1);
		registry.register(cap2);

		const enriched = registry.enrichWith(structa, ["cap1", "cap2"]);
		const proxy = enriched.createProxy() as any;

		assert.strictEqual(proxy.method1(), "cap1");
		assert.strictEqual(proxy.method2(), "cap2");
	});

	it("should throw error when manually enriching with non-existent capabilities", () => {
		const structa = new Structa("test", { value: 1 });

		assert.throws(() => registry.enrichWith(structa, ["nonexistent"]), {
			message: "Capabilities not found: nonexistent",
		});
	});

	it("should handle dependency ordering in manual enrichment", () => {
		const structa = new Structa("test", { value: 1 });

		const baseCap = {
			name: "base",
			capability: {
				apply: () => ({ base: () => "base" }),
			},
			dependencies: [],
		};

		const dependentCap = {
			name: "dependent",
			capability: {
				apply: (instance: any) => ({
					combined: () => `${instance.base()} + dependent`,
				}),
			},
			dependencies: ["base"],
		};

		registry.register(baseCap);
		registry.register(dependentCap);

		const enriched = registry.enrichWith(structa, ["dependent", "base"]);
		const proxy = enriched.createProxy() as any;

		assert.strictEqual(proxy.combined(), "base + dependent");
	});

	it("should throw error on circular dependencies in manual enrichment", () => {
		const structa = new Structa("test", { value: 1 });

		const cap1 = {
			name: "cap1",
			capability: { apply: () => ({}) },
			dependencies: ["cap2"],
		};

		const cap2 = {
			name: "cap2",
			capability: { apply: () => ({}) },
			dependencies: ["cap1"],
		};

		registry.register(cap1);
		registry.register(cap2);

		assert.throws(() => registry.enrichWith(structa, ["cap1", "cap2"]), {
			message: "Circular dependency detected in capabilities: cap1, cap2",
		});
	});

	it("should provide registry statistics", () => {
		const autoCap = {
			name: "auto",
			capability: { apply: () => ({}) },
			dependencies: [],
			autoApplyCondition: () => true,
			tags: ["auto"],
		};

		const manualCap = {
			name: "manual",
			capability: { apply: () => ({}) },
			dependencies: [],
			tags: ["manual"],
		};

		const untaggedCap = {
			name: "untagged",
			capability: { apply: () => ({}) },
			dependencies: [],
		};

		registry.register(autoCap);
		registry.register(manualCap);
		registry.register(untaggedCap);

		const stats = registry.getStats();

		assert.strictEqual(stats.totalCapabilities, 3);
		assert.strictEqual(stats.autoApplyCapabilities, 1);
		assert.strictEqual(stats.taggedCapabilities, 2);
		assert(stats.oldestRegistration instanceof Date);
		assert(stats.newestRegistration instanceof Date);
	});

	it("should return singleton instance", () => {
		const instance1 = CapabilityRegistry.getInstance();
		const instance2 = CapabilityRegistry.getInstance();

		assert.strictEqual(instance1, instance2);
	});
});
