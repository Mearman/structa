#!/usr/bin/env -S npx tsx
// examples/mutable-graph.ts
import { S } from "../index";

type Graph = { nodes: string[]; edges: readonly [string, string][] };

const g = new S<Graph>("Graph", { nodes: ["a", "b"], edges: [["a", "b"]] });

// add node and edge via fluent
g.fluent.with("nodes", [...g.state.nodes, "c"]).done();
g.fluent.with("edges", [...g.state.edges, ["b", "c"]]).done();

console.log("mutable-graph:", g.state);
