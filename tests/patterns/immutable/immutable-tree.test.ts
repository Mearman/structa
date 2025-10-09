import assert from "node:assert";
import { describe, it } from "node:test";
import { s } from "../../../src/index";

describe("immutable-tree", () => {
	it("should build immutable tree structure", () => {
		type Node = { name: string; children: { name: string }[] };

		const built = s<Node>("Tree", { name: "root", children: [] })
			.with({ children: [{ name: "a" }] })
			.build();

		assert.strictEqual(built.name, "root");
		assert.strictEqual(built.children.length, 1);
		assert.strictEqual(built.children[0].name, "a");
	});
});
