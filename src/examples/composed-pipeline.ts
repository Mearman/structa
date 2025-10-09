#!/usr/bin/env -S npx tsx
// examples/composed-pipeline.ts
import { Structa } from "../index";

export type T = { msg: string; count: number };

export const p1 = new Structa<{}, T, T>("P1", {}, (t) => ({
	...t,
	count: t.count + 1,
}));

export const p2 = new Structa<{}, T, T>("P2", {}, (t) => ({
	...t,
	msg: t.msg.toUpperCase(),
}));

export const composed = p1.pipe(p2);

export async function runPipeline(input: T): Promise<T> {
	return composed.run(input) as Promise<T> | T;
}
