// src/index.ts
export * from "./structa";
export * from "./types";

// Requested aliases:
export { Structa as S } from "./structa";

/**
 * `s` — builder helper.
 * Creates a Structa, returns its builder (staged immutable construction).
 */
import { Structa } from "./structa";
export function s<TState>(kind: string, initial: TState) {
	return Structa.of<TState>(kind, initial).builder;
}

// helpers
export * from './helpers';
