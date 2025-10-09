#!/usr/bin/env -S npx tsx
// examples/immutable-factory.ts
import { S } from "../index";

type Doc = { id: string; title: string; published: boolean };

const d = new S<Doc>("Doc", { id: "d1", title: "First", published: false });
const variant = d.factory.clone({ id: "d2", published: true });
const fork = d.factory.fork({ title: "Forked" });

console.log("immutable-factory:", variant.state, fork.state);
