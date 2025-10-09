#!/usr/bin/env -S npx tsx
// examples/single-definition.ts
import { S, s, Structa, type Immutable, type Serialiser } from "../index";

// 1) Define the state shape of our single "definition".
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

// 2) Serialiser (JSON in this example — you could swap this for anything)
const serializer: Serialiser<Definition> = {
	toJSON: (s: Readonly<Definition>) => JSON.stringify(s),
	fromJSON: (blob: unknown) => JSON.parse(blob as string) as Definition,
};

// 3) Create a mutable Structa (class alias S is identical to Structa)
const def = new S<Definition>("Definition", {
	meta: { id: "def-001", name: "Example", env: "dev" },
	database: { host: "localhost", port: 5432 },
	features: ["logging"],
	tree: { name: "root", children: [{ name: "nodeA" }] },
	graph: { nodes: ["root", "nodeA"], edges: [["root", "nodeA"]] },
	transforms: [],
});

// ---------- Fluent (mutable) ----------
def.fluent
	.with("features", ["logging", "metrics"])
	.with("database", { host: "db.internal", port: 5432 })
	.done();

// ---------- Builder (immutable snapshot) ----------
const snapshot: Immutable<Definition> = def.builder
	.with({
		meta: { ...def.state.meta, name: "Example (Staging)", env: "staging" },
	})
	.build();

// ---------- Factory (create variants) ----------
const devVariant = def.factory.clone({
	meta: { ...def.state.meta, env: "dev" },
});
const prodVariant = def.factory.fork({
	meta: { ...def.state.meta, env: "prod" },
});

// ---------- Declarative (serialise & rehydrate) ----------
const json = def.declarative(serializer).toJSON();
const rehydrated = def.declarative(serializer).fromJSON(json); // returns a fresh Structa<Definition>

// Continue editing the rehydrated one
rehydrated.fluent
	.with("features", [...rehydrated.state.features, "security"])
	.done();

// ---------- Pipeline / Compositional (runnable transforms) ----------
type InOut = Definition;

// Stage A: ensure host is prefixed, record transform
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

// Stage B: sort graph edges and record transform
const normaliseGraph = new Structa<{}, InOut, InOut>(
	"NormaliseGraph",
	{},
	(input: InOut) => {
		const next = structuredClone(input);
		const sorted = [...next.graph.edges].sort(
			([a1, b1], [a2, b2]) => a1.localeCompare(a2) || b1.localeCompare(b2)
		);
		next.graph = { nodes: next.graph.nodes, edges: sorted };
		next.transforms = [...next.transforms, "normaliseGraph"];
		return next;
	}
);

// Compose the pipeline (compositional pattern)
const pipeline = ensureHost.pipe(normaliseGraph);

// Execute the pipeline on the prod variant
async function runExample() {
	const processed = (await pipeline.run(prodVariant.state)) as Definition;

	// ---------- Bring everything together as one serialisable final definition ----------
	const finalDef: Immutable<Definition> = new Structa<Definition>(
		"Definition",
		processed
	).build();

	// ---------- s: builder helper (shorthand) ----------
	// You can also author a definition from scratch using the `s` alias:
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

	// Demo outputs (for illustration)
	console.log({
		snapshotEnv: snapshot.meta.env, // 'staging'
		devEnv: devVariant.state.meta.env, // 'dev'
		prodEnv: prodVariant.state.meta.env, // 'prod'
		processedHost: processed.database.host, // 'db://db.internal'
		transforms: processed.transforms, // ['ensureHost','normaliseGraph']
		finalFrozenName: finalDef.meta.name, // 'Example'
		altFeatures: altDef.features, // ['tracing']
	});
}

runExample();
