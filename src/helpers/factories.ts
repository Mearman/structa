import { Structa } from "../structa";
import type { Serialiser } from "../types";

/**
 * Factory functions for creating Structa instances.
 * These provide convenient constructors for common use cases.
 */

/**
 * Create a basic Structa instance
 */
export function createStructa<TState>(
	kind: string,
	initial: TState,
	serializer?: Serialiser<TState>
): Structa<TState> {
	return Structa.of(kind, initial, serializer);
}
