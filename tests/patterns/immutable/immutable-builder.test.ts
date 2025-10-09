import assert from "node:assert";
import { describe, it } from "node:test";
import { S, type Immutable } from "../../../src/index";

describe("immutable-builder", () => {
	it("should create immutable snapshot using builder pattern", () => {
		type User = { id: string; name: string; roles: string[] };

		const u = new S<User>("User", {
			id: "u1",
			name: "Bob",
			roles: ["user"],
		});
		const built: Immutable<User> = u.builder
			.with({ roles: ["user", "editor"] })
			.build();

		assert.strictEqual(built.id, "u1");
		assert.strictEqual(built.name, "Bob");
		assert.deepStrictEqual(built.roles, ["user", "editor"]);
		// Original should remain unchanged
		assert.deepStrictEqual(u.state.roles, ["user"]);
	});
});
