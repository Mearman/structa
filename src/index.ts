// src/index.ts
export * from "./capabilities";
export * from "./capability-registry";
export * from "./enriched-structa";
export * from "./structa";
export * from "./state-transitions";
export * from "./types";

// Status-based discriminated union exports
export type {
	StructaStatusState,
} from "./types";
export {
	isStructaStatusState,
	isMutableStatus,
	isImmutableStatus,
	isBuildingStatus,
} from "./types";
export {
	transitionToImmutable,
	transitionToMutable,
	transitionToBuilding,
	finalizeBuilding,
	cancelBuilding,
	stageChange,
	getEffectiveData,
	canMutate,
	isReadOnly,
} from "./state-transitions";

// Specialized classes
export { GraphStructa as Graph, GraphStructa } from "./graph-structa";
export { TreeStructa as Tree, TreeStructa } from "./tree-structa";
export type { TreeNode } from "./tree-structa";

// Requested aliases:
export { GraphStructa as GS } from "./graph-structa";
export { RunnableStructa as RS, Structa as S } from "./structa";
export { TreeStructa as TS } from "./tree-structa";

/**
 * `s` — builder helper.
 * Creates a Structa, returns its builder (staged immutable construction).
 */
import { Structa } from "./structa";
export function s<TState>(kind: string, initial: TState) {
	return Structa.of<TState>(kind, initial).builder;
}

/**
 * `rs` — RunnableStructa builder helper.
 * Creates a RunnableStructa, returns its builder (staged immutable construction).
 */
import { RunnableStructa } from "./structa";
export function rs<TState>(kind: string, initial: TState) {
	return new RunnableStructa<TState, TState, TState>(kind, initial).builder;
}

/**
 * `gs` — GraphStructa builder helper.
 * Creates a GraphStructa, returns its builder (staged immutable construction).
 */
import { GraphState, GraphStructa } from "./graph-structa";
export function gs<TNode = string, TEdge = unknown>(
	kind: string,
	initial: GraphState<TNode, TEdge>
) {
	return new GraphStructa(kind, initial).builder;
}

/**
 * `ts` — TreeStructa builder helper.
 * Creates a TreeStructa, returns its builder (staged immutable construction).
 */
import { TreeNode, TreeStructa } from "./tree-structa";
export function ts<T = unknown>(kind: string, initial: TreeNode<T>) {
	return new TreeStructa(kind, initial).builder;
}

// helpers
export * from "./helpers";
