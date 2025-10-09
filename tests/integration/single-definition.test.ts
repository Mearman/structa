import assert from "node:assert";
import { describe, it } from "node:test";
import {
	gs,
	rs,
	S,
	s,
	ts,
	TreeStructa,
	type Immutable,
	type Serialiser,
} from "../../src/index";

describe("single-definition", () => {
	type Definition = {
		meta: { id: string; name: string; env: "dev" | "staging" | "prod" };
		database: { host: string; port: number };
		features: ReadonlyArray<string>;
		tree: { name: string; children: ReadonlyArray<{ name: string }> };
		graph: {
			nodes: ReadonlyArray<string>;
			edges: ReadonlyArray<readonly [string, string]>;
		};
		transforms: ReadonlyArray<string>;
	};

	const serializer: Serialiser<Definition> = {
		toJSON: (s: Readonly<Definition>) => JSON.stringify(s),
		fromJSON: (blob: unknown) => JSON.parse(blob as string) as Definition,
	};

	it("should support fluent pattern (mutable)", () => {
		const def = new S<Definition>("Definition", {
			meta: { id: "def-001", name: "Example", env: "dev" },
			database: { host: "localhost", port: 5432 },
			features: ["logging"],
			tree: { name: "root", children: [{ name: "nodeA" }] },
			graph: { nodes: ["root", "nodeA"], edges: [["root", "nodeA"]] },
			transforms: [],
		});

		def.fluent
			.with("features", ["logging", "metrics"])
			.with("database", { host: "db.internal", port: 5432 })
			.done();

		assert.deepStrictEqual(def.state.features, ["logging", "metrics"]);
		assert.strictEqual(def.state.database.host, "db.internal");
	});

	it("should support builder pattern (immutable snapshot)", () => {
		const def = new S<Definition>("Definition", {
			meta: { id: "def-001", name: "Example", env: "dev" },
			database: { host: "localhost", port: 5432 },
			features: ["logging"],
			tree: { name: "root", children: [{ name: "nodeA" }] },
			graph: { nodes: ["root", "nodeA"], edges: [["root", "nodeA"]] },
			transforms: [],
		});

		const snapshot: Immutable<Definition> = def.builder
			.with({
				meta: {
					...def.state.meta,
					name: "Example (Staging)",
					env: "staging",
				},
			})
			.build();

		assert.strictEqual(snapshot.meta.name, "Example (Staging)");
		assert.strictEqual(snapshot.meta.env, "staging");
		// Original unchanged
		assert.strictEqual(def.state.meta.env, "dev");
	});

	it("should support factory pattern (create variants)", () => {
		const def = new S<Definition>("Definition", {
			meta: { id: "def-001", name: "Example", env: "dev" },
			database: { host: "localhost", port: 5432 },
			features: ["logging"],
			tree: { name: "root", children: [{ name: "nodeA" }] },
			graph: { nodes: ["root", "nodeA"], edges: [["root", "nodeA"]] },
			transforms: [],
		});

		const devVariant = def.factory.clone({
			meta: { ...def.state.meta, env: "dev" },
		});
		const prodVariant = def.factory.fork({
			meta: { ...def.state.meta, env: "prod" },
		});

		assert.strictEqual(devVariant.state.meta.env, "dev");
		assert.strictEqual(prodVariant.state.meta.env, "prod");
	});

	it("should support declarative pattern (serialise & rehydrate)", () => {
		const def = new S<Definition>("Definition", {
			meta: { id: "def-001", name: "Example", env: "dev" },
			database: { host: "localhost", port: 5432 },
			features: ["logging"],
			tree: { name: "root", children: [{ name: "nodeA" }] },
			graph: { nodes: ["root", "nodeA"], edges: [["root", "nodeA"]] },
			transforms: [],
		});

		const json = def.declarative(serializer).toJSON();
		const rehydrated = def.declarative(serializer).fromJSON(json);

		rehydrated.fluent
			.with("features", [...rehydrated.state.features, "security"])
			.done();

		assert.strictEqual(typeof json, "string");
		assert.deepStrictEqual(rehydrated.state.features, [
			"logging",
			"security",
		]);
	});

	it("should support builder helper (s shorthand)", () => {
		const altDef: Immutable<Definition> = s<Definition>("Definition", {
			meta: { id: "def-002", name: "Alt", env: "dev" },
			database: { host: "localhost", port: 5432 },
			features: [],
			tree: { name: "root", children: [] },
			graph: { nodes: [], edges: [] },
			transforms: [],
		})
			.with({ features: ["tracing"] })
			.build();

		assert.strictEqual(altDef.meta.name, "Alt");
		assert.deepStrictEqual(altDef.features, ["tracing"]);
	});

	it("should support specialized class builder helpers (rs, gs, ts)", () => {
		// Test RunnableStructa builder helper
		const runnableDef = rs<Definition>("RunnableDefinition", {
			meta: { id: "def-003", name: "Runnable", env: "dev" },
			database: { host: "localhost", port: 5432 },
			features: ["logging"],
			tree: { name: "root", children: [] },
			graph: { nodes: [], edges: [] },
			transforms: [],
		})
			.with({ features: ["logging", "runnable"] })
			.build();

		assert.strictEqual(runnableDef.meta.name, "Runnable");
		assert.deepStrictEqual(runnableDef.features, ["logging", "runnable"]);

		// Test GraphStructa builder helper
		const graphDef = gs("GraphDefinition", {
			nodes: ["A", "B"],
			edges: [["A", "B"]],
		}).build();

		assert.deepStrictEqual(graphDef.nodes, ["A", "B"]);
		assert.deepStrictEqual(graphDef.edges, [["A", "B"]]);

		// Test TreeStructa builder helper
		const treeDef = ts("TreeDefinition", {
			data: { name: "root", type: "folder" },
			children: [
				{ data: { name: "file1.txt", type: "file" }, children: [] },
			],
		}).build();

		assert.strictEqual(treeDef.data.name, "root");
		assert.strictEqual(treeDef.data.type, "folder");
		assert.strictEqual(treeDef.children[0].data.name, "file1.txt");
		assert.strictEqual(treeDef.children[0].data.type, "file");
	});

	it("should support TreeStructa with multiple capabilities", () => {
		// Create a simple tree first
		const simpleTree = new TreeStructa("SimpleTree", {
			data: "root",
			children: [
				{ data: "child1", children: [] },
				{ data: "child2", children: [] },
			],
		});

		// Test basic functionality
		assert.strictEqual(simpleTree.getAt([]), "root");
		assert.strictEqual(simpleTree.getAt([0]), "child1");
		assert.strictEqual(simpleTree.size, 3);
		assert.strictEqual(simpleTree.depth, 2);
	});
});
