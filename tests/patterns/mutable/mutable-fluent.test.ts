import assert from "node:assert";
import { describe, it } from "node:test";
import { S } from "../../../src/index";

describe("mutable-fluent", () => {
	it("should update state in-place using fluent API", () => {
		type Config = { name: string; enabled: boolean; tags: string[] };

		const cfg = new S<Config>("Config", {
			name: "app",
			enabled: false,
			tags: [],
		});

		// Mutable fluent: update in-place via chained `fluent.with(...).done()`
		cfg.fluent.with("enabled", true).with("tags", ["beta"]).done();

		assert.strictEqual(cfg.state.name, "app");
		assert.strictEqual(cfg.state.enabled, true);
		assert.deepStrictEqual(cfg.state.tags, ["beta"]);
	});
});
