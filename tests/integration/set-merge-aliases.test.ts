import assert from "node:assert";
import { describe, it } from "node:test";
import { Structa } from "../../src/structa";

describe("set and merge aliases", () => {
	type Config = {
		name: string;
		version: string;
		enabled: boolean;
		tags: string[];
	};

	describe("set() method", () => {
		it("should set a single property (mutable update)", () => {
			const cfg = new Structa<Config>("Config", {
				name: "MyApp",
				version: "1.0.0",
				enabled: false,
				tags: [],
			});

			cfg.set("enabled", true);
			assert.strictEqual(cfg.state.enabled, true);

			cfg.set("version", "1.1.0");
			assert.strictEqual(cfg.state.version, "1.1.0");
		});

		it("should be chainable", () => {
			const cfg = new Structa<Config>("Config", {
				name: "MyApp",
				version: "1.0.0",
				enabled: false,
				tags: [],
			});

			cfg.set("enabled", true)
				.set("version", "2.0.0")
				.set("tags", ["beta"]);

			assert.strictEqual(cfg.state.enabled, true);
			assert.strictEqual(cfg.state.version, "2.0.0");
			assert.deepStrictEqual(cfg.state.tags, ["beta"]);
		});

		it("should work equivalently to fluent.with", () => {
			const cfg1 = new Structa<Config>("Config", {
				name: "App1",
				version: "1.0.0",
				enabled: false,
				tags: [],
			});

			const cfg2 = new Structa<Config>("Config", {
				name: "App1",
				version: "1.0.0",
				enabled: false,
				tags: [],
			});

			cfg1.set("enabled", true).set("version", "1.1.0");
			cfg2.fluent.with("enabled", true).with("version", "1.1.0").done();

			assert.deepStrictEqual(cfg1.state, cfg2.state);
		});
	});

	describe("merge() method", () => {
		it("should merge partial state and return immutable snapshot", () => {
			const cfg = new Structa<Config>("Config", {
				name: "MyApp",
				version: "1.0.0",
				enabled: false,
				tags: [],
			});

			const snapshot = cfg.merge({ enabled: true, version: "2.0.0" });

			// Original state should be unchanged
			assert.strictEqual(cfg.state.enabled, false);
			assert.strictEqual(cfg.state.version, "1.0.0");

			// Snapshot should have merged values
			assert.strictEqual(snapshot.enabled, true);
			assert.strictEqual(snapshot.version, "2.0.0");
			assert.strictEqual(snapshot.name, "MyApp");
			assert.deepStrictEqual(snapshot.tags, []);
		});

		it("should return frozen immutable object", () => {
			const cfg = new Structa<Config>("Config", {
				name: "MyApp",
				version: "1.0.0",
				enabled: false,
				tags: [],
			});

			const snapshot = cfg.merge({ enabled: true });

			assert.strictEqual(Object.isFrozen(snapshot), true);

			// Attempting to modify should throw TypeError (strict mode or not)
			assert.throws(
				() => {
					// @ts-expect-error - intentionally trying to modify frozen object
					snapshot.enabled = false;
				},
				{
					name: "TypeError",
					message: /Cannot assign to read-only property/,
				}
			);
		});

		it("should work equivalently to builder.with().build()", () => {
			const cfg = new Structa<Config>("Config", {
				name: "MyApp",
				version: "1.0.0",
				enabled: false,
				tags: [],
			});

			const snapshot1 = cfg.merge({ enabled: true, version: "2.0.0" });
			const snapshot2 = cfg.builder
				.with({ enabled: true, version: "2.0.0" })
				.build();

			assert.deepStrictEqual(snapshot1, snapshot2);
		});

		it("should handle partial updates correctly", () => {
			const cfg = new Structa<Config>("Config", {
				name: "MyApp",
				version: "1.0.0",
				enabled: false,
				tags: ["alpha"],
			});

			const snapshot = cfg.merge({ enabled: true });

			assert.strictEqual(snapshot.enabled, true);
			assert.strictEqual(snapshot.name, "MyApp");
			assert.strictEqual(snapshot.version, "1.0.0");
			assert.deepStrictEqual(snapshot.tags, ["alpha"]);
		});

		it("should deeply freeze nested objects and arrays", () => {
			const cfg = new Structa<Config>("Config", {
				name: "MyApp",
				version: "1.0.0",
				enabled: false,
				tags: ["alpha", "beta"],
			});

			const snapshot = cfg.merge({ enabled: true });

			// Verify nested arrays are frozen
			assert.strictEqual(Object.isFrozen(snapshot.tags), true);

			// Attempting to modify top-level property should throw
			assert.throws(
				() => {
					// @ts-expect-error - intentionally trying to modify frozen object
					snapshot.enabled = false;
				},
				{
					name: "TypeError",
					message: /Cannot assign to read-only property/,
				}
			);

			// Array element assignment silently fails (non-strict mode) but doesn't change value
			const originalTag = snapshot.tags[0];
			snapshot.tags[0] = "gamma";
			assert.strictEqual(snapshot.tags[0], originalTag);

			// Array push throws because frozen arrays are non-extensible
			assert.throws(
				() => {
					snapshot.tags.push("delta");
				},
				{
					name: "TypeError",
					message: /object is not extensible/,
				}
			);
		});
	});

	describe("combined usage", () => {
		it("should allow using set for mutable updates and merge for immutable snapshots", () => {
			const cfg = new Structa<Config>("Config", {
				name: "MyApp",
				version: "1.0.0",
				enabled: false,
				tags: [],
			});

			// Mutable updates with set
			cfg.set("enabled", true).set("tags", ["beta"]);

			// Create immutable snapshot with merge
			const snapshot1 = cfg.merge({ version: "1.1.0" });

			assert.strictEqual(cfg.state.enabled, true);
			assert.strictEqual(cfg.state.version, "1.0.0"); // Original unchanged
			assert.strictEqual(snapshot1.version, "1.1.0"); // Snapshot has new version
			assert.strictEqual(snapshot1.enabled, true); // Snapshot includes previous updates

			// Further mutable updates
			cfg.set("version", "1.2.0");

			// Create another snapshot
			const snapshot2 = cfg.merge({ tags: ["beta", "stable"] });

			assert.strictEqual(snapshot2.version, "1.2.0");
			assert.deepStrictEqual(snapshot2.tags, ["beta", "stable"]);
		});
	});
});
