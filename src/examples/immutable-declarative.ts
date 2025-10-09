#!/usr/bin/env -S npx tsx
// examples/immutable-declarative.ts
import { S, type Serialiser } from "../index";

type Settings = { theme: string; volume: number };

const serializer: Serialiser<Settings> = {
	toJSON: (s) => JSON.stringify(s),
	fromJSON: (b) => JSON.parse(b as string) as Settings,
};

const s1 = new S<Settings>("Settings", { theme: "dark", volume: 10 });
const json = s1.declarative(serializer).toJSON();
const re = s1.declarative(serializer).fromJSON(json);
const frozen = re.build();

console.log("immutable-declarative:", frozen);
