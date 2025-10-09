#!/usr/bin/env -S npx tsx
// examples/mutable-builder.ts
import { S } from "../index";

type User = { id: string; name: string; roles: string[] };

const user = new S<User>("User", { id: "u1", name: "Alice", roles: ["user"] });

// Builder returns an immutable snapshot via build(), but we use it to stage changes
const snap = user.builder
	.with({ name: "Alice Cooper", roles: ["user", "admin"] })
	.build();

console.log("mutable-builder snapshot:", snap);
