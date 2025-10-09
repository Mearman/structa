import assert from "node:assert";
import { describe, it } from "node:test";
import { Structa, type Serialiser } from "../../src/index";

describe("custom-subclass", () => {
	type UserProfile = {
		id: string;
		username: string;
		email: string;
		role: "admin" | "user" | "guest";
		preferences: {
			theme: "light" | "dark";
			notifications: boolean;
		};
		createdAt: string;
		updatedAt: string;
	};

	class UserProfileStructa extends Structa<UserProfile> {
		constructor(
			initial: UserProfile,
			serializer?: Serialiser<UserProfile>
		) {
			super("UserProfile", initial, serializer);
		}

		promoteToAdmin(): this {
			return this.update((draft) => {
				draft.role = "admin";
				draft.updatedAt = new Date().toISOString();
			});
		}

		toggleNotifications(): this {
			return this.update((draft) => {
				draft.preferences.notifications =
					!draft.preferences.notifications;
				draft.updatedAt = new Date().toISOString();
			});
		}

		setTheme(theme: "light" | "dark"): this {
			return this.update((draft) => {
				draft.preferences.theme = theme;
				draft.updatedAt = new Date().toISOString();
			});
		}

		hasAdminAccess(): boolean {
			return this.state.role === "admin";
		}

		// ---------- Factory Pattern ----------
		get factory() {
			const self = this;
			return {
				clone(patch?: Partial<UserProfile>): UserProfileStructa {
					const next: UserProfile = {
						...structuredClone(self._state),
						...(patch ?? {}),
					};
					return new UserProfileStructa(next, self._serializer);
				},
				fork(patch?: Partial<UserProfile>): UserProfileStructa {
					return this.clone(patch);
				},
			};
		}
	}

	it("should create user profile with domain-specific methods", () => {
		const user = new UserProfileStructa({
			id: "user-001",
			username: "alice",
			email: "alice@example.com",
			role: "user",
			preferences: {
				theme: "light",
				notifications: true,
			},
			createdAt: new Date().toISOString(),
			updatedAt: new Date().toISOString(),
		});

		assert.strictEqual(user.state.username, "alice");
		assert.strictEqual(user.state.role, "user");
		assert.strictEqual(user.hasAdminAccess(), false);
	});

	it("should use custom domain methods to update state", () => {
		const user = new UserProfileStructa({
			id: "user-001",
			username: "alice",
			email: "alice@example.com",
			role: "user",
			preferences: {
				theme: "light",
				notifications: true,
			},
			createdAt: new Date().toISOString(),
			updatedAt: new Date().toISOString(),
		});

		user.setTheme("dark").toggleNotifications();

		assert.strictEqual(user.state.preferences.theme, "dark");
		assert.strictEqual(user.state.preferences.notifications, false);
	});

	it("should use inherited fluent pattern", () => {
		const user = new UserProfileStructa({
			id: "user-001",
			username: "alice",
			email: "alice@example.com",
			role: "user",
			preferences: {
				theme: "light",
				notifications: true,
			},
			createdAt: new Date().toISOString(),
			updatedAt: new Date().toISOString(),
		});

		user.fluent.with("email", "alice.updated@example.com").done();

		assert.strictEqual(user.state.email, "alice.updated@example.com");
	});

	it("should use inherited builder pattern for immutable snapshot", () => {
		const user = new UserProfileStructa({
			id: "user-001",
			username: "alice",
			email: "alice@example.com",
			role: "user",
			preferences: {
				theme: "light",
				notifications: true,
			},
			createdAt: new Date().toISOString(),
			updatedAt: new Date().toISOString(),
		});

		const snapshot = user.builder
			.with({
				username: "alice_snapshot",
				role: "admin",
			})
			.build();

		assert.strictEqual(snapshot.username, "alice_snapshot");
		assert.strictEqual(snapshot.role, "admin");
		// Original should remain unchanged
		assert.strictEqual(user.state.role, "user");
	});

	it("should clone with factory pattern", () => {
		const user = new UserProfileStructa({
			id: "user-001",
			username: "alice",
			email: "alice@example.com",
			role: "user",
			preferences: {
				theme: "light",
				notifications: true,
			},
			createdAt: new Date().toISOString(),
			updatedAt: new Date().toISOString(),
		});

		const adminUser = user.factory.clone();
		adminUser.promoteToAdmin();

		assert.strictEqual(adminUser.state.username, "alice");
		assert.strictEqual(adminUser.state.role, "admin");
		assert.strictEqual(adminUser.hasAdminAccess(), true);
		// Original should remain unchanged
		assert.strictEqual(user.state.role, "user");
	});

	it("should use inherited declarative pattern", () => {
		const user = new UserProfileStructa({
			id: "user-001",
			username: "alice",
			email: "alice@example.com",
			role: "user",
			preferences: {
				theme: "light",
				notifications: true,
			},
			createdAt: new Date().toISOString(),
			updatedAt: new Date().toISOString(),
		});

		const json = user.declarative().toJSON();
		const rehydrated = user.declarative().fromJSON(json);

		assert.strictEqual(rehydrated.state.username, "alice");
		assert.strictEqual(rehydrated.state.email, "alice@example.com");
	});
});
