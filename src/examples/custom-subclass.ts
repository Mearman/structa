#!/usr/bin/env -S npx tsx
// examples/custom-subclass.ts
import { AbstractStructu, Structa, type Serialiser } from "../index";

/**
 * Example: Extending AbstractStructu to create a domain-specific class.
 * This shows how to subclass and add custom domain logic while inheriting
 * all the patterns (fluent, builder, factory, declarative, pipeline).
 */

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

/**
 * UserProfileStructa — A custom subclass with domain-specific methods.
 */
class UserProfileStructa extends AbstractStructu<UserProfile> {
	constructor(initial: UserProfile, serializer?: Serialiser<UserProfile>) {
		super("UserProfile", initial, serializer);
	}

	// Custom domain method: promote user to admin
	promoteToAdmin(): this {
		return this.update((draft) => {
			draft.role = "admin";
			draft.updatedAt = new Date().toISOString();
		});
	}

	// Custom domain method: toggle notifications
	toggleNotifications(): this {
		return this.update((draft) => {
			draft.preferences.notifications = !draft.preferences.notifications;
			draft.updatedAt = new Date().toISOString();
		});
	}

	// Custom domain method: switch theme
	setTheme(theme: "light" | "dark"): this {
		return this.update((draft) => {
			draft.preferences.theme = theme;
			draft.updatedAt = new Date().toISOString();
		});
	}

	// Custom domain method: check permissions
	hasAdminAccess(): boolean {
		return this.state.role === "admin";
	}

	/**
	 * Custom clone method that returns UserProfileStructa instead of Structa.
	 *
	 * Note: We can't override `factory.clone()` directly because the base class
	 * returns Structa<TState>, which has additional methods (like `rehydrate`, `run`)
	 * that UserProfileStructa doesn't implement. Instead, we provide this method
	 * alongside the inherited factory for type-safe subclass cloning.
	 */
	clone(patch?: Partial<UserProfile>): UserProfileStructa {
		const next: UserProfile = {
			...structuredClone(this._state),
			...(patch ?? {}),
		};
		return new UserProfileStructa(next, this._serializer);
	}
}

// ---------- Usage Example ----------

// Create a new user profile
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

console.log("Initial user:", {
	username: user.state.username,
	role: user.state.role,
	hasAdmin: user.hasAdminAccess(),
});

// Use custom domain methods
user.setTheme("dark").toggleNotifications();

console.log("After theme change:", {
	theme: user.state.preferences.theme,
	notifications: user.state.preferences.notifications,
});

// Use inherited fluent pattern
user.fluent.with("email", "alice.updated@example.com").done();

console.log("After fluent update:", {
	email: user.state.email,
});

// Use inherited builder pattern for immutable snapshot
const snapshot = user.builder
	.with({
		username: "alice_snapshot",
		role: "admin",
	})
	.build();

console.log("Immutable snapshot:", {
	username: snapshot.username,
	role: snapshot.role,
	originalRole: user.state.role, // original unchanged
});

// Use custom clone method to create variants with correct type
const adminUser = user.clone();
adminUser.promoteToAdmin();

console.log("Cloned admin user:", {
	username: adminUser.state.username,
	role: adminUser.state.role,
	hasAdmin: adminUser.hasAdminAccess(),
});

// Can also use inherited factory (returns Structa, not UserProfileStructa)
// Useful when you need Structa-specific methods like rehydrate()
const genericClone = user.factory.clone({ username: "generic_alice" });

// Use inherited declarative pattern with default serializer
const json = user.declarative().toJSON();
const rehydrated = user.declarative().fromJSON(json);

console.log("Rehydrated user:", {
	username: (rehydrated.state as UserProfile).username,
	email: (rehydrated.state as UserProfile).email,
});

// Use inherited pipeline pattern
type ProfileTransform = UserProfile;

const validateEmail = new Structa<{}, ProfileTransform, ProfileTransform>(
	"ValidateEmail",
	{},
	(input: ProfileTransform) => {
		const next = structuredClone(input);
		if (!next.email.includes("@")) {
			next.email = `${next.email}@example.com`;
		}
		return next;
	}
);

const normalizeUsername = new Structa<{}, ProfileTransform, ProfileTransform>(
	"NormalizeUsername",
	{},
	(input: ProfileTransform) => {
		const next = structuredClone(input);
		next.username = next.username.toLowerCase().trim();
		return next;
	}
);

// Create a processing pipeline
const processPipeline = validateEmail.pipe(normalizeUsername);

async function processUser() {
	const testUser = new UserProfileStructa({
		id: "user-002",
		username: "  BOB  ",
		email: "bob",
		role: "guest",
		preferences: { theme: "light", notifications: false },
		createdAt: new Date().toISOString(),
		updatedAt: new Date().toISOString(),
	});

	const processed = (await processPipeline.run(
		testUser.state
	)) as ProfileTransform;

	console.log("Pipeline processed user:", {
		original: {
			username: testUser.state.username,
			email: testUser.state.email,
		},
		processed: { username: processed.username, email: processed.email },
	});
}

processUser();

console.log("\n✓ Custom subclass example demonstrates:");
console.log("  - Extending AbstractStructu with domain-specific methods");
console.log(
	"  - Inheriting all patterns (fluent, builder, factory, declarative, pipeline)"
);
console.log("  - Custom clone() method for type-safe subclass cloning");
console.log("  - Combining custom methods with inherited patterns");
