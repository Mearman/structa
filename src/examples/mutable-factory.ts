#!/usr/bin/env -S npx tsx
// examples/mutable-factory.ts
import { S } from "../index";

type Doc = { id: string; title: string; published: boolean };

const d = new S<Doc>("Doc", { id: "d1", title: "Hello", published: false });

const clone = d.factory.clone({ id: "d2", published: true });

console.log("mutable-factory original:", d.state, "clone:", clone.state);
