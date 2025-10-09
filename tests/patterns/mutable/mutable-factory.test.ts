import assert from "node:assert";
import { describe, it } from "node:test";
import { S } from "../../../src/index";

describe("mutable-factory", () => {
	it("should clone and create variants with factory pattern", () => {
		type Doc = { id: string; title: string; published: boolean };

		const d = new S<Doc>("Doc", {
			id: "d1",
			title: "Hello",
			published: false,
		});

		const clone = d.factory.clone({ id: "d2", published: true });

		assert.strictEqual(d.state.id, "d1");
		assert.strictEqual(d.state.title, "Hello");
		assert.strictEqual(d.state.published, false);

		assert.strictEqual(clone.state.id, "d2");
		assert.strictEqual(clone.state.title, "Hello");
		assert.strictEqual(clone.state.published, true);
	});
});
