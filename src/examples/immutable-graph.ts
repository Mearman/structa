#!/usr/bin/env -S npx tsx
// examples/immutable-graph.ts
import { s } from "../index";

type Graph = { nodes: string[]; edges: readonly [string, string][] };

const built = s<Graph>("Graph", { nodes: [], edges: [] })
	.with({ nodes: ["a", "b"], edges: [["a", "b"]] })
	.build();

console.log("immutable-graph:", built);
