#!/usr/bin/env -S npx tsx
// examples/mutable-compositional.ts
import { Structa } from "../index";

type Num = { value: number };

const inc = new Structa<{}, Num, Num>("Inc", {}, (n) => ({
	value: n.value + 1,
}));
const mul = new Structa<{}, Num, Num>("Mul", {}, (n) => ({
	value: n.value * 3,
}));

const pipeline = inc.pipe(mul);

(async () => {
	const res = await pipeline.run({ value: 2 });
	console.log("mutable-compositional result:", res);
})();
