/**
 * Core types and interfaces for the runtime enrichment system
 */

/**
 * Represents a capability that can be applied to enhance an instance at runtime
 */
export interface Capability<TInstance = StructaInstance, TArgs = unknown, TReturn = unknown> {
	/**
	 * Applies the capability to the given instance
	 */
	apply(instance: TInstance, args?: TArgs): TReturn;

	/**
	 * Optional name for the capability
	 */
	readonly name?: string;
}

/**
 * Type-safe enrichment that adds capabilities to a base type
 */
export type EnrichedWith<T, TCapabilities> = T & TCapabilities;

/**
 * Base capability interfaces
 */

/**
 * Logging capability for enriched instances
 */
export interface LoggingCapability {
	log(message: string, level?: "info" | "warn" | "error"): void;
	warn(message: string): void;
	error(message: string): void;
	info(message: string): void;
}

/**
 * Validation capability for enriched instances
 */
export interface ValidationCapability {
	validate(): boolean;
	getValidationErrors(): string[];
	isValid(): boolean;
}

/**
 * Serialization capability for enriched instances
 */
export interface SerializationCapability {
	toJSON(): Record<string, unknown>;
	toString(): string;
	serialize(): string;
}

/**
 * Event handling capability for enriched instances
 */
export interface EventCapability {
	on(event: string, handler: (...args: unknown[]) => void): void;
	off(event: string, handler?: (...args: unknown[]) => void): void;
	emit(event: string, ...args: unknown[]): void;
}

/**
 * Runnable capability for executing operations with input/output
 */
export interface RunnableCapability<TIn = unknown, TOut = unknown> {
	run(input: TIn): Promise<TOut> | TOut;
	withRunner<TState = Record<string, unknown>>(
		runner: (input: TIn, state: Readonly<TState>) => Promise<TOut> | TOut
	): unknown; // Returns the instance for chaining
	pipeWithErrorHandling<UOut>(
		next: RunnableCapability<TOut, UOut>,
		errorHandler?: (error: Error, input: TIn) => Promise<UOut> | UOut
	): RunnableCapability<TIn, UOut>;
	pipeAll<TStages extends readonly RunnableCapability<unknown, unknown>[]>(
		...stages: TStages
	): RunnableCapability<TIn, TStages extends readonly [...infer _, infer Last]
		? Last extends RunnableCapability<unknown, infer UOut>
			? UOut
			: never
		: never>;
}

/**
 * Graph capability for graph operations on enriched instances
 */
export interface GraphCapability<TNode = string, TEdge = unknown> {
	// Node and edge management
	addNode(node: TNode): void;
	removeNode(node: TNode): void;
	addEdge(from: TNode, to: TNode, data?: TEdge): void;
	removeEdge(from: TNode, to: TNode): void;

	// Graph queries
	getNeighbors(node: TNode): TNode[];
	getOutgoingNeighbors(node: TNode): TNode[];
	getIncomingNeighbors(node: TNode): TNode[];
	hasEdge(from: TNode, to: TNode): boolean;
	getEdgeData(from: TNode, to: TNode): TEdge | undefined;

	// Traversal algorithms
	bfs(start: TNode, target: TNode): TNode[] | null;
	dfs(start: TNode, target: TNode): TNode[] | null;
	findAllPaths(start: TNode, target: TNode, maxDepth?: number): TNode[][];

	// Graph analysis
	hasCycles(): boolean;
	getCycles(): TNode[][];
	topologicalSort(): TNode[] | null;
	getStats(): {
		nodeCount: number;
		edgeCount: number;
		hasCycles: boolean;
		isDirected: boolean;
		isConnected: boolean;
		density: number;
	};

	// Cycle-safe serialization
	toJSON(): unknown;
	fromJSON?(blob: unknown): GraphCapability<TNode, TEdge>;
};

/**
 * Labeled tuple type for graph edges with named elements.
 * Provides better self-documentation and IntelliSense support.
 */
export type GraphEdge<TNode, TEdge = unknown> = [from: TNode, to: TNode, data?: TEdge];

/**
 * Tree capability for hierarchical tree operations on enriched instances
 */
export interface TreeCapability<T = unknown> {
	// Path-based operations
	get(path: (string | number)[]): T | undefined;
	set(path: (string | number)[], value: T): void;
	has(path: (string | number)[]): boolean;
	delete(path: (string | number)[]): boolean;

	// Tree traversal
	traverse(visitor: (node: TreeNode<T>, path: (string | number)[]) => void): void;
	find(predicate: (node: TreeNode<T>, path: (string | number)[]) => boolean): Array<{ node: TreeNode<T>; path: (string | number)[] }>;
	filter(predicate: (node: TreeNode<T>, path: (string | number)[]) => boolean): Array<{ node: TreeNode<T>; path: (string | number)[] }>;

	// Tree manipulation
	insert(path: (string | number)[], node: TreeNode<T>): void;
	remove(path: (string | number)[]): TreeNode<T> | undefined;
	move(fromPath: (string | number)[], toPath: (string | number)[]): boolean;

	// Tree analysis
	depth(): number;
	size(): number;
	height(): number;
	isBalanced(): boolean;

	// Tree utilities
	clone(): TreeCapability<T>;
	equals(other: TreeCapability<T>): boolean;
	toArray(): T[];
	fromArray(array: T[]): void;
}

/**
 * Helper types for method signature inference
 */

/**
 * Extracts method keys from a type
 */
export type MethodKeys<T> = {
	[K in keyof T]: T[K] extends (...args: any[]) => any ? K : never;
}[keyof T];

/**
 * Extracts the signature of a specific method
 */
export type MethodSignature<T, K extends keyof T> = T[K] extends (
	...args: infer A
) => infer R
	? (...args: A) => R
	: never;

/**
 * Extracts all method signatures from a type as a mapped type
 */
export type MethodSignatures<T> = {
	[K in MethodKeys<T>]: MethodSignature<T, K>;
};

/**
 * Creates a capability interface from method signatures
 */
export type CapabilityFromMethods<T> = {
	[K in MethodKeys<T>]: MethodSignature<T, K>;
};

/**
 * Utility type to make all properties of T optional except for required capability methods
 */
export type PartialExceptCapabilities<T, TCapabilities> = Partial<T> &
	TCapabilities;

/**
 * Type guard to check if an object has been enriched with specific capabilities
 */
export function hasCapabilities<T, TCapabilities>(
	obj: unknown,
	capabilities: (keyof TCapabilities)[]
): obj is EnrichedWith<T, TCapabilities> {
	return isValidCapability<TCapabilities>(obj, capabilities);
}

/**
 * Utility types for enhanced type safety
 */

/**
 * Constrains instance types for capabilities to ensure they have required properties
 */
export type StructaInstance<T = unknown> = T & {
	readonly kind?: string;
	state?: unknown;
	update?: (updater: (state: unknown) => void) => void;
};

/**
 * More specific constraint for Structa-like instances that capabilities can work with
 */
export type CapabilityCompatibleInstance<TState = unknown> = {
	readonly kind: string;
	state: Readonly<TState>;
	update: (updater: (draft: TState) => void) => unknown;
} & Record<string, unknown>;

/**
 * Utility type to extract state type from a capability-compatible instance
 */
export type StateOf<TInstance> = TInstance extends CapabilityCompatibleInstance<infer TState>
	? TState
	: unknown;

/**
 * Utility type to ensure a capability works with properly typed instances
 */
export type TypedCapability<
	TInstance extends CapabilityCompatibleInstance<any>,
	TArgs = unknown,
	TReturn = unknown
> = Capability<TInstance, TArgs, TReturn>;

/**
 * Type-safe state updater function for immutable state mutations
 */
export type StateUpdater<TState> = (prevState: Readonly<TState>) => TState;

/**
 * Typed event handler for event capabilities
 */
export type EventHandler<TArgs extends readonly unknown[] = []> = (...args: TArgs) => void;

/**
 * Tree state structure that capabilities expect
 */
export type TreeState<T = unknown> = {
	data: T;
	children: TreeNode<T>[];
};

/**
 * Tree node structure for hierarchical data
 */
export type TreeNode<T = unknown> = {
	data: T;
	children: TreeNode<T>[];
};

/**
 * Utility type for tree paths (arrays of strings or numbers)
 */
export type TreePath = (string | number)[];

/**
 * Utility type for tree visitor functions
 */
export type TreeVisitor<T> = (node: TreeNode<T>, path: TreePath) => void;

/**
 * Utility type for tree predicate functions
 */
export type TreePredicate<T> = (node: TreeNode<T>, path: TreePath) => boolean;

/**
 * Utility type for tree find results
 */
export type TreeFindResult<T> = {
	node: TreeNode<T>;
	path: TreePath;
};

/**
 * Utility type for tree operations that return nodes
 */
export type TreeOperationResult<T> = TreeNode<T> | undefined;

/**
 * Utility type for tree array operations
 */
export type TreeArrayOperation<T> = {
	toArray: () => T[];
	fromArray: (array: T[]) => void;
};

/**
 * Runtime type guards for enhanced type safety
 */

/**
 * Type guard to validate instance objects
 */
export function isValidInstance<T extends StructaInstance>(
	obj: unknown
): obj is T {
	return (
		typeof obj === "object" &&
		obj !== null &&
		(typeof (obj as any).kind === "string" || (obj as any).kind === undefined) &&
		((obj as any).state === undefined || typeof (obj as any).state === "object")
	);
}

/**
 * Type guard to validate state objects
 */
export function isValidState<TState extends Record<string, unknown>>(
	obj: unknown
): obj is TState {
	return typeof obj === "object" && obj !== null;
}

/**
 * Type guard to validate capability objects
 */
export function isValidCapability<TCapability>(
	obj: unknown,
	requiredMethods: (keyof TCapability)[]
): obj is TCapability {
	if (typeof obj !== "object" || obj === null) return false;

	return requiredMethods.every((method) => typeof (obj as any)[method] === "function");
}
