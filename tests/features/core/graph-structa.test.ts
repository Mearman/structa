import assert from "node:assert";
import { describe, it } from "node:test";
import { GraphStructa } from "../../../src/index";

describe("GraphStructa", () => {
	it("should create a graph and add nodes/edges", () => {
		const graph = new GraphStructa<string, unknown>("TestGraph", {
			nodes: [],
			edges: [],
		});

		graph.addNode("A");
		graph.addNode("B");
		graph.addEdge("A", "B");

		assert.deepStrictEqual(graph.state.nodes, ["A", "B"]);
		assert.strictEqual(graph.state.edges.length, 1);
		assert.deepStrictEqual(graph.state.edges[0], ["A", "B", undefined]);
	});

	it("should find paths using BFS", () => {
		const graph = new GraphStructa<string, unknown>("TestGraph", {
			nodes: ["A", "B", "C", "D"],
			edges: [
				["A", "B"],
				["B", "C"],
				["C", "D"],
			],
		});

		const path = graph.bfs("A", "D");
		assert.deepStrictEqual(path, ["A", "B", "C", "D"]);
	});

	it("should find paths using DFS", () => {
		const graph = new GraphStructa<string, unknown>("TestGraph", {
			nodes: ["A", "B", "C", "D"],
			edges: [
				["A", "B"],
				["B", "C"],
				["C", "D"],
			],
		});

		const path = graph.dfs("A", "D");
		assert.deepStrictEqual(path, ["A", "B", "C", "D"]);
	});

	it("should detect cycles", () => {
		const acyclicGraph = new GraphStructa<string, unknown>("Acyclic", {
			nodes: ["A", "B", "C"],
			edges: [
				["A", "B"],
				["B", "C"],
			],
		});

		const cyclicGraph = new GraphStructa<string, unknown>("Cyclic", {
			nodes: ["A", "B", "C"],
			edges: [
				["A", "B"],
				["B", "C"],
				["C", "A"],
			],
		});

		assert.strictEqual(acyclicGraph.hasCycles(), false);
		assert.strictEqual(cyclicGraph.hasCycles(), true);
	});

	it("should serialize and deserialize graphs", () => {
		const original = new GraphStructa<string, string>("TestGraph", {
			nodes: ["A", "B", "C"],
			edges: [
				["A", "B", "edge1"],
				["B", "C", "edge2"],
			],
		});

		const json = original.toJSON();
		const deserialized = GraphStructa.fromJSON(json);

		assert.deepStrictEqual(deserialized.state.nodes, original.state.nodes);
		assert.deepStrictEqual(deserialized.state.edges, original.state.edges);
		assert.strictEqual(deserialized.kind, original.kind);
	});

	it("should get neighbors", () => {
		const graph = new GraphStructa<string, unknown>("TestGraph", {
			nodes: ["A", "B", "C"],
			edges: [
				["A", "B"],
				["B", "C"],
				["A", "C"],
			],
		});

		const neighbors = graph.getNeighbors("A");
		assert.deepStrictEqual(neighbors.sort(), ["B", "C"]);
	});

	it("should perform topological sort on DAG", () => {
		const graph = new GraphStructa<string, unknown>("DAG", {
			nodes: ["A", "B", "C", "D"],
			edges: [
				["A", "B"],
				["A", "C"],
				["B", "D"],
				["C", "D"],
			],
		});

		const sorted = graph.topologicalSort();
		assert(sorted !== null);
		// A should come before B and C, B and C before D
		const aIndex = sorted!.indexOf("A");
		const bIndex = sorted!.indexOf("B");
		const cIndex = sorted!.indexOf("C");
		const dIndex = sorted!.indexOf("D");

		assert(aIndex < bIndex);
		assert(aIndex < cIndex);
		assert(bIndex < dIndex);
		assert(cIndex < dIndex);
	});

	it("should return null for topological sort on cyclic graph", () => {
		const cyclicGraph = new GraphStructa<string, unknown>("Cyclic", {
			nodes: ["A", "B", "C"],
			edges: [
				["A", "B"],
				["B", "C"],
				["C", "A"],
			],
		});

		const sorted = cyclicGraph.topologicalSort();
		assert.strictEqual(sorted, null);
	});

	it("should get graph statistics", () => {
		const graph = new GraphStructa<string, unknown>("TestGraph", {
			nodes: ["A", "B", "C"],
			edges: [
				["A", "B"],
				["B", "C"],
			],
		});

		const stats = graph.getStats();
		assert.strictEqual(stats.nodeCount, 3);
		assert.strictEqual(stats.edgeCount, 2);
		assert.strictEqual(stats.hasCycles, false);
		assert.strictEqual(typeof stats.density, "number");
	});

	it("should support labeled tuples for better type safety and clarity", () => {
		// Create a graph with labeled tuple edges
		const graph = new GraphStructa<string, { weight: number }>("WeightedGraph", {
			nodes: [],
			edges: [] as Array<[from: string, to: string, data?: { weight: number }]>,
		});

		// Add nodes and edges using labeled tuple syntax
		graph.addNode("A");
		graph.addNode("B");
		graph.addNode("C");
		graph.addEdge("A", "B", { weight: 5 });
		graph.addEdge("B", "C", { weight: 3 });
		graph.addEdge("A", "C", { weight: 8 });

		// Verify the structure uses labeled tuples
		assert.strictEqual(graph.state.nodes.length, 3);
		assert.strictEqual(graph.state.edges.length, 3);

		// Test that we can access edge data with proper typing
		const edgeDataAB = graph.getEdgeData("A", "B");
		assert.deepStrictEqual(edgeDataAB, { weight: 5 });

		const edgeDataBC = graph.getEdgeData("B", "C");
		assert.deepStrictEqual(edgeDataBC, { weight: 3 });

		// Test serialization preserves labeled tuple structure
		const serialized = graph.toJSON();
		const deserialized = GraphStructa.fromJSON(serialized);

		assert.deepStrictEqual(deserialized.state.nodes, ["A", "B", "C"]);
		assert.strictEqual(deserialized.state.edges.length, 3);

		// Verify deserialized edges maintain the labeled tuple structure
		const deserializedEdgeData = deserialized.getEdgeData("A", "B");
		assert.deepStrictEqual(deserializedEdgeData, { weight: 5 });
	});
});
