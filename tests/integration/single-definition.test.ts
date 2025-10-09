import assert from "node:assert";
import { describe, it } from "node:test";
import { S, s, Structa, type Immutable, type Serialiser } from "../../src/index";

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

	it("should support pipeline pattern (runnable transforms)", async () => {
		type InOut = Definition;

		const ensureHost = new Structa<{}, InOut, InOut>(
			"EnsureHost",
			{},
			(input: InOut) => {
				const next = structuredClone(input);
				if (!next.database.host.startsWith("db://")) {
					next.database.host = `db://${next.database.host}`;
				}
				next.transforms = [...next.transforms, "ensureHost"];
				return next;
			}
		);

		const normaliseGraph = new Structa<{}, InOut, InOut>(
			"NormaliseGraph",
			{},
			(input: InOut) => {
				const next = structuredClone(input);
				const sorted = [...next.graph.edges].sort(
					([a1, b1], [a2, b2]) =>
						a1.localeCompare(a2) || b1.localeCompare(b2)
				);
				next.graph = { nodes: next.graph.nodes, edges: sorted };
				next.transforms = [...next.transforms, "normaliseGraph"];
				return next;
			}
		);

		const pipeline = ensureHost.pipe(normaliseGraph);

		const def = new S<Definition>("Definition", {
			meta: { id: "def-001", name: "Example", env: "prod" },
			database: { host: "db.internal", port: 5432 },
			features: ["logging"],
			tree: { name: "root", children: [{ name: "nodeA" }] },
			graph: { nodes: ["root", "nodeA"], edges: [["root", "nodeA"]] },
			transforms: [],
		});

		const processed = (await pipeline.run(def.state)) as Definition;

		assert.strictEqual(processed.database.host, "db://db.internal");
		assert.deepStrictEqual(processed.transforms, [
			"ensureHost",
			"normaliseGraph",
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
});
