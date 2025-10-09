#!/usr/bin/env -S npx tsx
// examples/immutable-builder.ts
import { S, type Immutable } from "../index";

type User = { id: string; name: string; roles: string[] };

const u = new S<User>("User", { id: "u1", name: "Bob", roles: ["user"] });
const built: Immutable<User> = u.builder
	.with({ roles: ["user", "editor"] })
	.build();

console.log("immutable-builder:", built);
