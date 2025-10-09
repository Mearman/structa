import assert from "node:assert";
import { describe, it } from "node:test";
import { treeCapability } from "../../../src/example-capabilities";
import { Structa, enrichedStructa } from "../../../src/index";

describe("Tree Capability", () => {
	it("should apply tree capability to a tree structa", () => {
		const treeStructa = new Structa("Tree", {
			data: "root",
			children: []
		});

		const enriched = enrichedStructa(treeStructa).enrich(treeCapability);
		const proxy = enriched.createProxy() as any;

		assert(typeof proxy.get === "function");
		assert(typeof proxy.set === "function");
		assert(typeof proxy.traverse === "function");
		assert.strictEqual(proxy.get([]), "root");
	});

	it("should provide all tree methods", () => {
		const treeStructa = new Structa("Tree", {
			data: "root",
			children: []
		});

		const enriched = enrichedStructa(treeStructa).enrich(treeCapability);
		const proxy = enriched.createProxy() as any;

		// Path-based operations
		assert(typeof proxy.get === "function");
		assert(typeof proxy.set === "function");
		assert(typeof proxy.has === "function");
		assert(typeof proxy.delete === "function");

		// Tree traversal
		assert(typeof proxy.traverse === "function");
		assert(typeof proxy.find === "function");
		assert(typeof proxy.filter === "function");

		// Tree manipulation
		assert(typeof proxy.insert === "function");
		assert(typeof proxy.remove === "function");
		assert(typeof proxy.move === "function");

		// Tree analysis
		assert(typeof proxy.depth === "function");
		assert(typeof proxy.size === "function");
		assert(typeof proxy.height === "function");
		assert(typeof proxy.isBalanced === "function");

		// Tree utilities
		assert(typeof proxy.clone === "function");
		assert(typeof proxy.equals === "function");
		assert(typeof proxy.toArray === "function");
		assert(typeof proxy.fromArray === "function");
	});

	it("should handle path-based operations", () => {
		const treeStructa = new Structa("Tree", {
			data: "root",
			children: [
				{ data: "child1", children: [] },
				{ data: "child2", children: [] }
			]
		});

		const enriched = enrichedStructa(treeStructa).enrich(treeCapability);
		const proxy = enriched.createProxy() as any;

		// Test get
		assert.strictEqual(proxy.get([]), "root");
		assert.strictEqual(proxy.get([0]), "child1");
		assert.strictEqual(proxy.get([1]), "child2");

		// Test set
		proxy.set([0], "modified-child1");
		assert.strictEqual(proxy.get([0]), "modified-child1");

		// Test has
		assert.strictEqual(proxy.has([]), true);
		assert.strictEqual(proxy.has([0]), true);
		assert.strictEqual(proxy.has([1]), true);
		assert.strictEqual(proxy.has([999]), false);

		// Test delete - delete the last element
		assert.strictEqual(proxy.delete([1]), true);
		assert.strictEqual(proxy.has([1]), false);
		assert.strictEqual(proxy.has([0]), true); // [0] should still exist
	});

	it("should traverse tree", () => {
		const treeStructa = new Structa("Tree", {
			data: "root",
			children: [
				{ data: "child1", children: [{ data: "leaf", children: [] }] }
			]
		});

		const enriched = enrichedStructa(treeStructa).enrich(treeCapability);
		const proxy = enriched.createProxy() as any;

		const visited: string[] = [];
		proxy.traverse((node: any, path: (string | number)[]) => {
			visited.push(`${node.data}:${path.join('.')}`);
		});

		assert.strictEqual(visited.length, 3);
		assert(visited.includes("root:"));
		assert(visited.includes("child1:0"));
		assert(visited.includes("leaf:0.0"));
	});

	it("should find nodes", () => {
		const treeStructa = new Structa("Tree", {
			data: "root",
			children: [
				{ data: "child1", children: [] },
				{ data: "child2", children: [] }
			]
		});

		const enriched = enrichedStructa(treeStructa).enrich(treeCapability);
		const proxy = enriched.createProxy() as any;

		const leaves = proxy.find((node: any) => node.children.length === 0);
		assert.strictEqual(leaves.length, 2); // child1 and child2 are leaves, root has children
	});

	it("should calculate tree properties", () => {
		const treeStructa = new Structa("Tree", {
			data: "root",
			children: [
				{
					data: "child1",
					children: [{ data: "leaf", children: [] }]
				}
			]
		});

		const enriched = enrichedStructa(treeStructa).enrich(treeCapability);
		const proxy = enriched.createProxy() as any;

		assert.strictEqual(proxy.size(), 3);
		assert.strictEqual(proxy.depth(), 3); // root -> child1 -> leaf
		assert.strictEqual(proxy.height(), 2); // max edges from root
	});

	it("should clone tree", () => {
		const treeStructa = new Structa("Tree", {
			data: "root",
			children: []
		});

		const enriched = enrichedStructa(treeStructa).enrich(treeCapability);
		const proxy = enriched.createProxy() as any;

		const cloned = proxy.clone();
		assert.strictEqual(cloned.get([]), "root");

		// Modify clone
		cloned.set([], "modified");
		assert.strictEqual(proxy.get([]), "root");
		assert.strictEqual(cloned.get([]), "modified");
	});
});