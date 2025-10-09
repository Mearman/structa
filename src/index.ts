// src/index.ts
export * from "./structu";
export * from "./types";

// Requested aliases:
export { Structa as S } from "./structu";

/**
 * `s` — builder helper.
 * Creates a Structa, returns its builder (staged immutable construction).
 */
import { Structa } from "./structu";
export function s<TState>(kind: string, initial: TState) {
	return Structa.of<TState>(kind, initial).builder;
}
