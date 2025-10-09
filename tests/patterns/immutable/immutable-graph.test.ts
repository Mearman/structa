import assert from "node:assert";
import { describe, it } from "node:test";
import { s } from "../../../src/index";

describe("immutable-graph", () => {
	it("should build immutable graph structure", () => {
		type Graph = { nodes: string[]; edges: readonly [string, string][] };

		const built = s<Graph>("Graph", { nodes: [], edges: [] })
			.with({ nodes: ["a", "b"], edges: [["a", "b"]] })
			.build();

		assert.deepStrictEqual(built.nodes, ["a", "b"]);
		assert.strictEqual(built.edges.length, 1);
		assert.deepStrictEqual(built.edges[0], ["a", "b"]);
	});
});
