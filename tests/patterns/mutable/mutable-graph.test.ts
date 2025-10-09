import assert from "node:assert";
import { describe, it } from "node:test";
import { S } from "../../../src/index";

describe("mutable-graph", () => {
	it("should mutate graph structure in place", () => {
		type Graph = { nodes: string[]; edges: readonly [string, string][] };

		const g = new S<Graph>("Graph", {
			nodes: ["a", "b"],
			edges: [["a", "b"]],
		});

		// add node and edge via fluent
		g.fluent.with("nodes", [...g.state.nodes, "c"]).done();
		g.fluent.with("edges", [...g.state.edges, ["b", "c"]]).done();

		assert.deepStrictEqual(g.state.nodes, ["a", "b", "c"]);
		assert.strictEqual(g.state.edges.length, 2);
		assert.deepStrictEqual(g.state.edges[0], ["a", "b"]);
		assert.deepStrictEqual(g.state.edges[1], ["b", "c"]);
	});
});
