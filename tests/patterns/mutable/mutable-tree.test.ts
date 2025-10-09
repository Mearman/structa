import assert from "node:assert";
import { describe, it } from "node:test";
import { S } from "../../../src/index";

describe("mutable-tree", () => {
	it("should mutate tree structure in place", () => {
		type Node = { name: string; children: { name: string }[] };

		const t = new S<Node>("Tree", {
			name: "root",
			children: [{ name: "a" }],
		});

		// mutate tree by replacing children
		t.fluent.with("children", [...t.state.children, { name: "b" }]).done();

		assert.strictEqual(t.state.name, "root");
		assert.strictEqual(t.state.children.length, 2);
		assert.strictEqual(t.state.children[0].name, "a");
		assert.strictEqual(t.state.children[1].name, "b");
	});
});
