import { Structa } from "../structa";

/**
 * Returns an immutable clone of the passed Structa instance, runs the callback, and returns the result.
 * Useful for small scoped immutable edits where you want to operate on a cloned instance.
 */
export function withImmutable<TState, R = unknown>(
	s: Structa<TState>,
	fn: (clone: Structa<TState>) => R
): R {
	const clone = s.asImmutable();
	return fn(clone);
}
