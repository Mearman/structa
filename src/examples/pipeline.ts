#!/usr/bin/env -S npx tsx
// examples/pipeline.ts
import { Structa } from "../index";

type Data = { x: number };

const step1 = new Structa<{}, Data, Data>("Step1", {}, (d) => ({ x: d.x + 1 }));
const step2 = new Structa<{}, Data, Data>("Step2", {}, (d) => ({
	x: d.x * 10,
}));

const pipeline = step1.pipe(step2);

(async () => {
	const out = await pipeline.run({ x: 2 });
	console.log("pipeline out:", out);
})();
