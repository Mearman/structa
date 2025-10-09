#!/usr/bin/env -S npx tsx
// examples/serialization.ts
import { type Serialiser } from "../index";

export type T = { msg: string; count: number };

export const ser: Serialiser<T> = {
	toJSON: (t) => JSON.stringify(t),
	fromJSON: (b) => JSON.parse(b as string) as T,
};

export function serialize(t: T): unknown {
	return ser.toJSON(t);
}

export function deserialize(blob: unknown): T {
	return ser.fromJSON(blob);
}
