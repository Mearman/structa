#!/usr/bin/env -S npx tsx
// examples/immutable-fluent.ts
import { s } from "../index";

type Config = { name: string; enabled: boolean; tags: string[] };

const builder = s<Config>("Config", { name: "app", enabled: false, tags: [] });
const snap = builder.with({ enabled: true, tags: ["stable"] }).build();

console.log("immutable-fluent:", snap);
