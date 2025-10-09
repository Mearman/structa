#!/usr/bin/env -S npx tsx
// examples/immutable-compositional.ts
import { Structa } from "../index";

type Num = { value: number };

const inc = new Structa<{}, Num, Num>("Inc", {}, (n) => ({
	value: n.value + 1,
}));
const dbl = new Structa<{}, Num, Num>("Dbl", {}, (n) => ({
	value: n.value * 2,
}));

const pipeline = inc.pipe(dbl);

(async () => {
	const out = await pipeline.run({ value: 3 });
	console.log("immutable-compositional:", out);
})();
