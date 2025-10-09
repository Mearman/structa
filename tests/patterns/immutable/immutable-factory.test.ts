import assert from "node:assert";
import { describe, it } from "node:test";
import { S } from "../../../src/index";

describe("immutable-factory", () => {
	it("should create variants using factory pattern", () => {
		type Doc = { id: string; title: string; published: boolean };

		const d = new S<Doc>("Doc", {
			id: "d1",
			title: "First",
			published: false,
		});
		const variant = d.factory.clone({ id: "d2", published: true });
		const fork = d.factory.fork({ title: "Forked" });

		assert.strictEqual(variant.state.id, "d2");
		assert.strictEqual(variant.state.title, "First");
		assert.strictEqual(variant.state.published, true);

		assert.strictEqual(fork.state.id, "d1");
		assert.strictEqual(fork.state.title, "Forked");
		assert.strictEqual(fork.state.published, false);
	});
});
