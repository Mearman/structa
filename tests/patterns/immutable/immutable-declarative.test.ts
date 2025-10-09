import assert from "node:assert";
import { describe, it } from "node:test";
import { S, type Serialiser } from "../../../src/index";

describe("immutable-declarative", () => {
	it("should serialize and deserialize using declarative pattern", () => {
		type Settings = { theme: string; volume: number };

		const serializer: Serialiser<Settings> = {
			toJSON: (s) => JSON.stringify(s),
			fromJSON: (b) => JSON.parse(b as string) as Settings,
		};

		const s1 = new S<Settings>("Settings", { theme: "dark", volume: 10 });
		const json = s1.declarative(serializer).toJSON();
		const re = s1.declarative(serializer).fromJSON(json);
		const frozen = re.build();

		assert.strictEqual(frozen.theme, "dark");
		assert.strictEqual(frozen.volume, 10);
		assert.strictEqual(typeof json, "string");
	});
});
