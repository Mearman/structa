import assert from "node:assert";
import { describe, it } from "node:test";
import { S, type Serialiser } from "../../../src/index";

describe("mutable-declarative", () => {
	it("should serialize and restore state using declarative pattern", () => {
		type Settings = { theme: string; volume: number };

		const settings: Settings = { theme: "light", volume: 5 };

		const serializer: Serialiser<Settings> = {
			toJSON: (s) => JSON.stringify(s),
			fromJSON: (b) => JSON.parse(b as string) as Settings,
		};

		const s1 = new S<Settings>("Settings", settings);
		const blob = s1.declarative(serializer).toJSON();
		const restored = s1.declarative(serializer).fromJSON(blob);

		assert.strictEqual(typeof blob, "string");
		assert.strictEqual(restored.state.theme, "light");
		assert.strictEqual(restored.state.volume, 5);
	});
});
