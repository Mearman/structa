#!/usr/bin/env -S npx tsx
// examples/immutable-tree.ts
import { s } from "../index";

type Node = { name: string; children: { name: string }[] };

const built = s<Node>("Tree", { name: "root", children: [] })
	.with({ children: [{ name: "a" }] })
	.build();

console.log("immutable-tree:", built);
