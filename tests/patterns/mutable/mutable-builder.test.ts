import assert from "node:assert";
import { describe, it } from "node:test";
import { S } from "../../../src/index";

describe("mutable-builder", () => {
	it("should create immutable snapshot while original remains mutable", () => {
		type User = { id: string; name: string; roles: string[] };

		const user = new S<User>("User", {
			id: "u1",
			name: "Alice",
			roles: ["user"],
		});

		// Builder returns an immutable snapshot via build()
		const snap = user.builder
			.with({ name: "Alice Cooper", roles: ["user", "admin"] })
			.build();

		assert.strictEqual(snap.id, "u1");
		assert.strictEqual(snap.name, "Alice Cooper");
		assert.deepStrictEqual(snap.roles, ["user", "admin"]);
		// Original should remain unchanged
		assert.strictEqual(user.state.name, "Alice");
		assert.deepStrictEqual(user.state.roles, ["user"]);
	});
});
