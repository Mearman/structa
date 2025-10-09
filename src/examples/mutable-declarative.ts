#!/usr/bin/env -S npx tsx
// examples/mutable-declarative.ts
import { S, type Serialiser } from "../index";

type Settings = { theme: string; volume: number };

const settings: Settings = { theme: "light", volume: 5 };

const serializer: Serialiser<Settings> = {
	toJSON: (s) => JSON.stringify(s),
	fromJSON: (b) => JSON.parse(b as string) as Settings,
};

const s1 = new S<Settings>("Settings", settings);
const blob = s1.declarative(serializer).toJSON();
const restored = s1.declarative(serializer).fromJSON(blob);

console.log("mutable-declarative blob:", blob, "restored:", restored.state);
