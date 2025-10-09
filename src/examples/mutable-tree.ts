#!/usr/bin/env -S npx tsx
// examples/mutable-tree.ts
import { S } from "../index";

type Node = { name: string; children: { name: string }[] };

const t = new S<Node>("Tree", { name: "root", children: [{ name: "a" }] });

// mutate tree by replacing children
t.fluent.with("children", [...t.state.children, { name: "b" }]).done();

console.log("mutable-tree:", t.state);
