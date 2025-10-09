#!/usr/bin/env -S npx tsx
// examples/mutable-fluent.ts
import { S } from "../index";

type Config = { name: string; enabled: boolean; tags: string[] };

const cfg = new S<Config>("Config", { name: "app", enabled: false, tags: [] });

// Mutable fluent: update in-place via chained `fluent.with(...).done()`
cfg.fluent.with("enabled", true).with("tags", ["beta"]).done();

console.log("mutable-fluent:", cfg.state);
