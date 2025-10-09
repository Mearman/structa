import assert from "node:assert";
import { describe, it } from "node:test";
import { s } from "../../../src/index";

describe("immutable-fluent", () => {
	it("should create immutable snapshot with fluent API", () => {
		type Config = { name: string; enabled: boolean; tags: string[] };

		const builder = s<Config>("Config", {
			name: "app",
			enabled: false,
			tags: [],
		});
		const snap = builder.with({ enabled: true, tags: ["stable"] }).build();

		assert.strictEqual(snap.name, "app");
		assert.strictEqual(snap.enabled, true);
		assert.deepStrictEqual(snap.tags, ["stable"]);
	});
});
