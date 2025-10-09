import type {
	Capability,
	EventCapability,
	LoggingCapability,
	RunnableCapability,
	SerializationCapability,
	ValidationCapability,
} from "./capabilities";
import type { StructaInstance } from "./capabilities/core";

/**
 * Example capability implementations for common use cases
 */

/**
 * Logging capability implementation
 */
export class LoggingCapabilityImpl
	implements Capability<StructaInstance, void, LoggingCapability>
{
	readonly name = "logging";

	apply(instance: StructaInstance): LoggingCapability {
		return {
			log: (
				message: string,
				level: "info" | "warn" | "error" = "info"
			) => {
				const timestamp = new Date().toISOString();
				const prefix = `[${timestamp}] [${instance.kind || "Structa"}]`;
				switch (level) {
					case "error":
						console.error(`${prefix} ERROR: ${message}`);
						break;
					case "warn":
						console.warn(`${prefix} WARN: ${message}`);
						break;
					default:
						console.log(`${prefix} INFO: ${message}`);
				}
			},
			warn: (message: string) => {
				this.apply(instance).log(message, "warn");
			},
			error: (message: string) => {
				this.apply(instance).log(message, "error");
			},
			info: (message: string) => {
				this.apply(instance).log(message, "info");
			},
		};
	}
}

/**
 * Validation capability implementation
 */
export class ValidationCapabilityImpl
	implements Capability<StructaInstance, void, ValidationCapability>
{
	readonly name = "validation";

	private validators = new Map<string, (value: unknown) => string | null>();

	/**
	 * Add a validation rule
	 */
	addValidator(key: string, validator: (value: unknown) => string | null): this {
		this.validators.set(key, validator);
		return this;
	}

	/**
	 * Remove a validation rule
	 */
	removeValidator(key: string): this {
		this.validators.delete(key);
		return this;
	}

	apply(instance: StructaInstance): ValidationCapability {
		const self = this;
		const getValidationErrors = (): string[] => {
			const errors: string[] = [];
			const state = (instance.state || instance) as Record<string, unknown>;

			for (const [key, validator] of self.validators) {
				try {
					const error = validator(
						state[key] !== undefined ? state[key] : state
					);
					if (error) {
						errors.push(`${key}: ${error}`);
					}
				} catch (err) {
					errors.push(`${key}: Validation failed with error: ${err}`);
				}
			}
			return errors;
		};

		return {
			validate: (): boolean => {
				return getValidationErrors().length === 0;
			},
			getValidationErrors,
			isValid: (): boolean => {
				return getValidationErrors().length === 0;
			},
		};
	}
}

/**
 * Caching capability implementation
 */
export interface CachingCapability {
	set(key: string, value: unknown, ttl?: number): void;
	get<T = unknown>(key: string): T | undefined;
	has(key: string): boolean;
	delete(key: string): boolean;
	clear(): void;
	size(): number;
}

export class CachingCapabilityImpl
	implements Capability<StructaInstance, void, CachingCapability>
{
	readonly name = "caching";

	private cache = new Map<string, { value: unknown; expires?: number }>();

	apply(instance: StructaInstance): CachingCapability {
		const self = this;
		return {
			set: (key: string, value: any, ttl?: number): void => {
				const expires = ttl ? Date.now() + ttl : undefined;
				self.cache.set(key, { value, expires });
			},
			get: <T = any>(key: string): T | undefined => {
				const entry = self.cache.get(key);
				if (!entry) return undefined;

				if (entry.expires && Date.now() > entry.expires) {
					self.cache.delete(key);
					return undefined;
				}

				return entry.value as T;
			},
			has: (key: string): boolean => {
				const entry = self.cache.get(key);
				if (!entry) return false;

				if (entry.expires && Date.now() > entry.expires) {
					self.cache.delete(key);
					return false;
				}

				return true;
			},
			delete: (key: string): boolean => {
				return self.cache.delete(key);
			},
			clear: (): void => {
				self.cache.clear();
			},
			size: (): number => {
				// Clean expired entries
				for (const [key, entry] of self.cache) {
					if (entry.expires && Date.now() > entry.expires) {
						self.cache.delete(key);
					}
				}
				return self.cache.size;
			},
		};
	}
}

/**
 * Serialization capability implementation
 */
export class SerializationCapabilityImpl
	implements Capability<StructaInstance, void, SerializationCapability>
{
	readonly name = "serialization";

	apply(instance: StructaInstance): SerializationCapability {
		return {
			toJSON: (): Record<string, any> => {
				const state = instance.state || instance;
				return {
					kind: instance.kind || "unknown",
					state: JSON.parse(JSON.stringify(state)),
					timestamp: new Date().toISOString(),
				};
			},
			toString: (): string => {
				const json = this.apply(instance).toJSON();
				return JSON.stringify(json, null, 2);
			},
			serialize: (): string => {
				return this.apply(instance).toString();
			},
		};
	}
}

/**
 * Event handling capability implementation
 */
export class EventCapabilityImpl
	implements Capability<StructaInstance, void, EventCapability>
{
	readonly name = "events";

	private events = new Map<string, Set<(...args: unknown[]) => void>>();

	apply(instance: StructaInstance): EventCapability {
		const self = this;
		return {
			on: (event: string, handler: (...args: unknown[]) => void): void => {
				if (!self.events.has(event)) {
					self.events.set(event, new Set());
				}
				self.events.get(event)!.add(handler);
			},
			off: (event: string, handler?: (...args: unknown[]) => void): void => {
				if (!self.events.has(event)) return;

				if (handler) {
					self.events.get(event)!.delete(handler);
				} else {
					self.events.delete(event);
				}
			},
			emit: (event: string, ...args: unknown[]): void => {
				const handlers = self.events.get(event);
				if (!handlers) return;

				for (const handler of handlers) {
					try {
						handler(...args);
					} catch (error) {
						console.error(
							`Event handler error for "${event}":`,
							error
						);
					}
				}
			},
		};
	}
}

/**
 * Observable capability for reactive state changes
 */
export interface ObservableCapability {
	subscribe(callback: (newState: unknown, oldState: unknown) => void): () => void;
	notify(): void;
}

export class ObservableCapabilityImpl
	implements Capability<StructaInstance, void, ObservableCapability>
{
	readonly name = "observable";

	private subscribers = new Set<(newState: unknown, oldState: unknown) => void>();
	private lastState: unknown;

	apply(instance: StructaInstance): ObservableCapability {
		const self = this;

		// Initialize lastState with the current state when the capability is first applied
		if (self.lastState === undefined) {
			self.lastState = JSON.parse(JSON.stringify(instance.state || instance));
		}

		return {
			subscribe: (
				callback: (newState: any, oldState: any) => void
			): (() => void) => {
				self.subscribers.add(callback);
				return () => self.subscribers.delete(callback);
			},
			notify: (): void => {
				const currentState = instance.state || instance;
				const currentStateSnapshot = JSON.parse(JSON.stringify(currentState));

				if (JSON.stringify(self.lastState) !== JSON.stringify(currentStateSnapshot)) {
					for (const subscriber of self.subscribers) {
						try {
							subscriber(currentStateSnapshot, JSON.parse(JSON.stringify(self.lastState)));
						} catch (error) {
							console.error(
								"Observable subscriber error:",
								error
							);
						}
					}
					self.lastState = currentStateSnapshot;
				}
			},
		};
	}
}

/**
 * Timing capability for performance monitoring
 */
export interface TimingCapability {
	startTimer(label: string): void;
	endTimer(label: string): number;
	getTimer(label: string): number | undefined;
	clearTimer(label: string): void;
	clearAllTimers(): void;
}

export class TimingCapabilityImpl
	implements Capability<StructaInstance, void, TimingCapability>
{
	readonly name = "timing";

	private timers = new Map<string, number>();

	apply(instance: StructaInstance): TimingCapability {
		const self = this;
		return {
			startTimer: (label: string): void => {
				self.timers.set(label, Date.now());
			},
			endTimer: (label: string): number => {
				const start = self.timers.get(label);
				if (!start) {
					throw new Error(`Timer "${label}" was not started`);
				}
				const duration = Date.now() - start;
				self.timers.delete(label);
				return duration;
			},
			getTimer: (label: string): number | undefined => {
				const start = self.timers.get(label);
				return start ? Date.now() - start : undefined;
			},
			clearTimer: (label: string): void => {
				self.timers.delete(label);
			},
			clearAllTimers: (): void => {
				self.timers.clear();
			},
		};
	}
}

/**
 * Runnable capability implementation
 */
export class RunnableCapabilityImpl<TIn = unknown, TOut = unknown>
	implements Capability<any, void, RunnableCapability<TIn, TOut>>
{
	readonly name = "runnable";

	private runners = new WeakMap<any, (input: TIn, state: Readonly<any>) => Promise<TOut> | TOut>();

	apply(instance: any): RunnableCapability<TIn, TOut> {
		const self = this;
		return {
			run: (input: TIn): Promise<TOut> | TOut => {
				const runner = self.runners.get(instance);
				if (!runner) {
					throw new Error(
						`RunnableCapability has no runner configured. Use withRunner() to add one.`
					);
				}

				try {
					const result = runner(input, instance.state || instance);
					// If result is a Promise, wrap it with error handling
					if (result instanceof Promise) {
						return result.catch((error) => {
							const enhancedError = new Error(
								`Execution failed: ${
									error instanceof Error
										? error.message
										: String(error)
								}`
							);
							(enhancedError as any).cause = error;
							throw enhancedError;
						});
					}
					return result;
				} catch (error) {
					// Enhance error with context for sync errors
					const enhancedError = new Error(
						`Execution failed: ${
							error instanceof Error ? error.message : String(error)
						}`
					);
					(enhancedError as any).cause = error;
					throw enhancedError;
				}
			},

			withRunner: (
				runner: (input: TIn, state: Readonly<any>) => Promise<TOut> | TOut
			): RunnableCapability<TIn, TOut> => {
				self.runners.set(instance, runner);
				return self.apply(instance);
			},

			pipeWithErrorHandling: <UOut>(
				next: RunnableCapability<TOut, UOut>,
				errorHandler?: (error: Error, input: TIn) => Promise<UOut> | UOut
			): RunnableCapability<TIn, UOut> => {
				const currentRunner = self.runners.get(instance);
				if (!currentRunner) {
					throw new Error(
						`Cannot pipe RunnableCapability without a runner. Use withRunner() first.`
					);
				}

				const composedRunner = async (
					input: TIn,
					state: Readonly<any>
				): Promise<UOut> => {
					try {
						const mid = await currentRunner(input, state);
						return await next.run(mid);
					} catch (error) {
						if (errorHandler) {
							return await errorHandler(error as Error, input);
						}
						throw error; // Re-throw if no error handler
					}
				};

				self.runners.set(instance, composedRunner as any);
				return self.apply(instance) as any;
			},

			pipeAll: <TStages extends readonly RunnableCapability<any, any>[]>(
				...stages: TStages
			): RunnableCapability<TIn, any> => {
				const currentRunner = self.runners.get(instance);
				if (!currentRunner) {
					throw new Error(
						`Cannot pipe RunnableCapability without a runner. Use withRunner() first.`
					);
				}

				// Compose all stages sequentially
				const composedRunner = async (
					input: TIn,
					state: Readonly<any>
				): Promise<any> => {
					let result = await currentRunner(input, state);
					for (const stage of stages) {
						result = await stage.run(result);
					}
					return result;
				};

				self.runners.set(instance, composedRunner as any);
				return self.apply(instance) as any;
			},
		};
	}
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
}

export class GraphCapabilityImpl<TNode = string, TEdge = unknown>
	implements Capability<any, void, GraphCapability<TNode, TEdge>>
{
	readonly name = "graph";

	apply(instance: any): GraphCapability<TNode, TEdge> {
		// Ensure the instance has the required graph state structure
		if (!instance.state || !Array.isArray(instance.state.nodes) || !Array.isArray(instance.state.edges)) {
			throw new Error("GraphCapability requires instance with state containing nodes[] and edges[] arrays");
		}

		const getState = () => instance.state;
		const updateState = (updater: (state: any) => void) => {
			if (typeof instance.update === 'function') {
				instance.update(updater);
			} else {
				// Fallback for instances without update method
				updater(instance.state);
			}
		};
		const setState = (newState: any) => {
			if (typeof instance.update === 'function') {
				instance.update(() => newState);
			} else {
				// Fallback for instances without update method
				Object.assign(instance.state, newState);
			}
		};

		return {
			// Node and edge management
			addNode: (node: TNode): void => {
				const state = getState();
				if (!state.nodes.includes(node)) {
					updateState((s: any) => {
						s.nodes.push(node);
					});
				}
			},

			removeNode: (node: TNode): void => {
				updateState((s: any) => {
					s.nodes = s.nodes.filter((n: TNode) => n !== node);
					s.edges = s.edges.filter(
						([from, to]: [from: TNode, to: TNode, data?: TEdge]) => from !== node && to !== node
					);
				});
			},

			addEdge: (from: TNode, to: TNode, data?: TEdge): void => {
				this.apply(instance).addNode(from);
				this.apply(instance).addNode(to);
				updateState((s: any) => {
					s.edges.push([from, to, data] as [from: TNode, to: TNode, data?: TEdge]);
				});
			},

			removeEdge: (from: TNode, to: TNode): void => {
				updateState((s: any) => {
					s.edges = s.edges.filter(([f, t]: [from: TNode, to: TNode, data?: TEdge]) => !(f === from && t === to));
				});
			},

			// Graph queries
			getNeighbors: (node: TNode): TNode[] => {
				const state = getState();
				return state.edges
					.filter(([from, to]: [TNode, TNode, TEdge?]) => from === node || to === node)
					.map(([from, to]: [TNode, TNode, TEdge?]) => (from === node ? to : from));
			},

			getOutgoingNeighbors: (node: TNode): TNode[] => {
				const state = getState();
				return state.edges
					.filter(([from]: [TNode, TNode, TEdge?]) => from === node)
					.map(([, to]: [TNode, TNode, TEdge?]) => to);
			},

			getIncomingNeighbors: (node: TNode): TNode[] => {
				const state = getState();
				return state.edges
					.filter(([, to]: [TNode, TNode, TEdge?]) => to === node)
					.map(([from]: [TNode, TNode, TEdge?]) => from);
			},

			hasEdge: (from: TNode, to: TNode): boolean => {
				const state = getState();
				return state.edges.some(([f, t]: [TNode, TNode, TEdge?]) => f === from && t === to);
			},

			getEdgeData: (from: TNode, to: TNode): TEdge | undefined => {
				const state = getState();
				const edge = state.edges.find(([f, t]: [TNode, TNode, TEdge?]) => f === from && t === to);
				return edge?.[2];
			},

			// Traversal algorithms
			bfs: (start: TNode, target: TNode): TNode[] | null => {
				const state = getState();
				const visited = new Set<TNode>();
				const queue: Array<{ node: TNode; path: TNode[] }> = [
					{ node: start, path: [start] },
				];

				while (queue.length > 0) {
					const { node, path } = queue.shift()!;

					if (node === target) {
						return path;
					}

					if (!visited.has(node)) {
						visited.add(node);

						for (const neighbor of this.apply(instance).getNeighbors(node)) {
							if (!visited.has(neighbor)) {
								queue.push({
									node: neighbor,
									path: [...path, neighbor],
								});
							}
						}
					}
				}

				return null;
			},

			dfs: (start: TNode, target: TNode): TNode[] | null => {
				const state = getState();
				const visited = new Set<TNode>();
				const stack: Array<{ node: TNode; path: TNode[] }> = [
					{ node: start, path: [start] },
				];

				while (stack.length > 0) {
					const { node, path } = stack.pop()!;

					if (node === target) {
						return path;
					}

					if (!visited.has(node)) {
						visited.add(node);

						for (const neighbor of this.apply(instance).getNeighbors(node)) {
							if (!visited.has(neighbor)) {
								stack.push({
									node: neighbor,
									path: [...path, neighbor],
								});
							}
						}
					}
				}

				return null;
			},

			findAllPaths: (start: TNode, target: TNode, maxDepth = 10): TNode[][] => {
				const paths: TNode[][] = [];
				const visited = new Set<TNode>();

				const dfs = (current: TNode, path: TNode[]) => {
					if (path.length > maxDepth) return;

					if (current === target) {
						paths.push([...path]);
						return;
					}

					visited.add(current);

					for (const neighbor of this.apply(instance).getNeighbors(current)) {
						if (!visited.has(neighbor)) {
							dfs(neighbor, [...path, neighbor]);
						}
					}

					visited.delete(current);
				};

				dfs(start, [start]);
				return paths;
			},

			// Graph analysis
			hasCycles: (): boolean => {
				const state = getState();
				const visited = new Set<TNode>();
				const recStack = new Set<TNode>();

				const hasCycleDFS = (node: TNode): boolean => {
					if (recStack.has(node)) return true;
					if (visited.has(node)) return false;

					visited.add(node);
					recStack.add(node);

					for (const neighbor of this.apply(instance).getOutgoingNeighbors(node)) {
						if (hasCycleDFS(neighbor)) return true;
					}

					recStack.delete(node);
					return false;
				};

				for (const node of state.nodes) {
					if (!visited.has(node) && hasCycleDFS(node)) {
						return true;
					}
				}

				return false;
			},

			getCycles: (): TNode[][] => {
				const state = getState();
				const cycles: TNode[][] = [];
				const visited = new Set<TNode>();
				const path: TNode[] = [];

				const findCycles = (node: TNode, start: TNode) => {
					visited.add(node);
					path.push(node);

					for (const neighbor of this.apply(instance).getOutgoingNeighbors(node)) {
						if (neighbor === start && path.length > 2) {
							cycles.push([...path, start]);
						} else if (!visited.has(neighbor)) {
							findCycles(neighbor, start);
						}
					}

					path.pop();
					visited.delete(node);
				};

				for (const node of state.nodes) {
					findCycles(node, node);
				}

				return cycles;
			},

			topologicalSort: (): TNode[] | null => {
				if (this.apply(instance).hasCycles()) return null;

				const state = getState();
				const visited = new Set<TNode>();
				const temp = new Set<TNode>();
				const result: TNode[] = [];

				const visit = (node: TNode): boolean => {
					if (temp.has(node)) return false; // cycle detected
					if (visited.has(node)) return true;

					temp.add(node);

					for (const neighbor of this.apply(instance).getOutgoingNeighbors(node)) {
						if (!visit(neighbor)) return false;
					}

					temp.delete(node);
					visited.add(node);
					result.unshift(node);
					return true;
				};

				for (const node of state.nodes) {
					if (!visited.has(node) && !visit(node)) {
						return null; // cycle detected
					}
				}

				return result;
			},

			getStats: () => {
				const state = getState();
				const nodeCount = state.nodes.length;
				const edgeCount = state.edges.length;
				const hasCycles = this.apply(instance).hasCycles();
				const isDirected = this.isDirected(instance);
				const isConnected = this.isConnected(instance);

				return {
					nodeCount,
					edgeCount,
					hasCycles,
					isDirected,
					isConnected,
					density:
						nodeCount > 1
							? (2 * edgeCount) / (nodeCount * (nodeCount - 1))
							: 0,
				};
			},

			// Cycle-safe serialization
			toJSON: (): unknown => {
				const state = getState();
				// Create a map of node references for cycle detection
				const nodeRefs = new Map<TNode, number>();
				state.nodes.forEach((node: TNode, index: number) => nodeRefs.set(node, index));

				return {
					nodes: state.nodes,
					edges: state.edges.map(([from, to, data]: [TNode, TNode, TEdge?]) => [
						nodeRefs.get(from),
						nodeRefs.get(to),
						data,
					]),
					kind: instance.kind || "Graph",
				};
			},

			fromJSON: (blob: unknown): GraphCapability<TNode, TEdge> => {
				const data = blob as {
					nodes?: TNode[];
					edges?: Array<[number, number, TEdge?]>;
					kind?: string;
				};

				const nodes = data.nodes || [];
				const newState = {
					nodes,
					edges: (data.edges || []).map(([fromIdx, toIdx, edgeData]: [number, number, TEdge?]) => [
						nodes[fromIdx],
						nodes[toIdx],
						edgeData,
					]),
				};

				// Update the instance state using update method
				instance.update((draft: any) => {
					Object.assign(draft, newState);
				});

				return this.apply(instance);
			},
		};
	}

	private isDirected(instance: any): boolean {
		const state = instance.state;
		for (const [from, to] of state.edges) {
			if (!this.apply(instance).hasEdge(to, from)) return true;
		}
		return false;
	}

	private isConnected(instance: any): boolean {
		const state = instance.state;
		if (state.nodes.length === 0) return true;
		const visited = new Set();
		const stack = [state.nodes[0]];

		while (stack.length > 0) {
			const node = stack.pop();
			if (!visited.has(node)) {
				visited.add(node);
				for (const neighbor of this.apply(instance).getNeighbors(node)) {
					if (!visited.has(neighbor)) {
						stack.push(neighbor);
					}
				}
			}
		}

		return visited.size === state.nodes.length;
	}
}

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
	traverse(visitor: (node: any, path: (string | number)[]) => void): void;
	find(predicate: (node: any, path: (string | number)[]) => boolean): Array<{ node: any; path: (string | number)[] }>;
	filter(predicate: (node: any, path: (string | number)[]) => boolean): Array<{ node: any; path: (string | number)[] }>;

	// Tree manipulation
	insert(path: (string | number)[], node: any): void;
	remove(path: (string | number)[]): any | undefined;
	move(fromPath: (string | number)[], toPath: (string | number)[]): boolean;

	// Tree analysis
	depth(): number;
	size(): number;
	height(): number;
	isBalanced(): boolean;

	// Tree utilities
	clone(): TreeCapability<T>;
	equals(other: TreeCapability<T>): boolean;
	toArray(): any[];
	fromArray(array: any[]): void;
}

export class TreeCapabilityImpl<T = unknown>
	implements Capability<any, void, TreeCapability<T>>
{
	readonly name = "tree";

	apply(instance: any): TreeCapability<T> {
		// Ensure the instance has tree-like state structure
		if (!instance.state || !instance.state.data || !Array.isArray(instance.state.children)) {
			throw new Error("TreeCapability requires instance with tree state containing data and children[]");
		}

		const getState = () => instance.state;
		const updateState = (updater: (state: any) => void) => {
			if (typeof instance.update === 'function') {
				instance.update(updater);
			} else {
				// Fallback for instances without update method
				updater(instance.state);
			}
		};

		const getNodeAt = (node: any, path: (string | number)[]): any => {
			if (path.length === 0) return node;
			const [first, ...rest] = path;
			if (typeof first === "number") {
				if (first >= node.children.length) return undefined;
				return getNodeAt(node.children[first], rest);
			}
			return undefined; // Named paths not supported
		};

		const setNodeAt = (node: any, path: (string | number)[], value: T): boolean => {
			if (path.length === 0) {
				node.data = value;
				return true;
			}
			const [first, ...rest] = path;
			if (typeof first === "number") {
				if (first >= node.children.length) return false;
				return setNodeAt(node.children[first], rest, value);
			}
			return false;
		};

		const hasNodeAt = (node: any, path: (string | number)[]): boolean => {
			if (path.length === 0) return true;
			const [first, ...rest] = path;
			if (typeof first === "number") {
				if (first >= node.children.length) return false;
				return hasNodeAt(node.children[first], rest);
			}
			return false;
		};

		const deleteNodeAt = (node: any, path: (string | number)[]): any => {
			if (path.length === 1) {
				const [index] = path;
				if (typeof index === "number" && index < node.children.length) {
					return node.children.splice(index, 1)[0];
				}
				return undefined;
			}
			const [first, ...rest] = path;
			if (typeof first === "number") {
				if (first >= node.children.length) return undefined;
				return deleteNodeAt(node.children[first], rest);
			}
			return undefined;
		};

		const insertNodeAt = (node: any, path: (string | number)[], childNode: any): boolean => {
			if (path.length === 0) {
				node.children.push(childNode);
				return true;
			}
			const [first, ...rest] = path;
			if (typeof first === "number") {
				if (first >= node.children.length) return false;
				return insertNodeAt(node.children[first], rest, childNode);
			}
			return false;
		};

		const traverseNode = (node: any, path: (string | number)[], visitor: (node: any, path: (string | number)[]) => void): void => {
			visitor(node, path);
			node.children.forEach((child: any, index: number) => {
				traverseNode(child, [...path, index], visitor);
			});
		};

		const findNodes = (node: any, path: (string | number)[], predicate: (node: any, path: (string | number)[]) => boolean): Array<{ node: any; path: (string | number)[] }> => {
			const results: Array<{ node: any; path: (string | number)[] }> = [];
			traverseNode(node, path, (n, p) => {
				if (predicate(n, p)) results.push({ node: n, path: p });
			});
			return results;
		};

		const getDepth = (node: any): number => {
			if (node.children.length === 0) return 1;
			return 1 + Math.max(...node.children.map((child: any) => getDepth(child)));
		};

		const getSize = (node: any): number => {
			let count = 1; // Count the current node
			for (const child of node.children) {
				count += getSize(child);
			}
			return count;
		};

		const getHeight = (node: any): number => {
			if (node.children.length === 0) return 0;
			return 1 + Math.max(...node.children.map((child: any) => getHeight(child)));
		};

		const isBalanced = (node: any): boolean => {
			const heights = node.children.map((child: any) => getHeight(child));
			if (heights.length === 0) return true;
			const minHeight = Math.min(...heights);
			const maxHeight = Math.max(...heights);
			return maxHeight - minHeight <= 1;
		};

		const cloneTree = (node: any): any => {
			return {
				data: node.data,
				children: node.children.map((child: any) => cloneTree(child))
			};
		};

		const treesEqual = (a: any, b: any): boolean => {
			if (a.data !== b.data) return false;
			if (a.children.length !== b.children.length) return false;
			for (let i = 0; i < a.children.length; i++) {
				if (!treesEqual(a.children[i], b.children[i])) return false;
			}
			return true;
		};

		const treeToArray = (node: any): any[] => {
			const result = [node.data];
			for (const child of node.children) {
				result.push(...treeToArray(child));
			}
			return result;
		};

		const arrayToTree = (array: any[], index = 0): { node: any; nextIndex: number } => {
			const data = array[index];
			const children: any[] = [];
			let currentIndex = index + 1;

			// For simplicity, assume each node has a fixed number of children
			// In a real implementation, you'd need metadata about tree structure
			// This is a basic implementation
			const node = { data, children };
			return { node, nextIndex: currentIndex };
		};

		return {
			// Path-based operations
			get: (path: (string | number)[]): T | undefined => {
				const node = getNodeAt(getState(), path);
				return node?.data;
			},

			set: (path: (string | number)[], value: T): void => {
				updateState((state) => {
					setNodeAt(state, path, value);
				});
			},

			has: (path: (string | number)[]): boolean => {
				return hasNodeAt(getState(), path);
			},

			delete: (path: (string | number)[]): boolean => {
				let deleted = false;
				updateState((state) => {
					const result = deleteNodeAt(state, path);
					deleted = result !== undefined;
				});
				return deleted;
			},

			// Tree traversal
			traverse: (visitor: (node: any, path: (string | number)[]) => void): void => {
				traverseNode(getState(), [], visitor);
			},

			find: (predicate: (node: any, path: (string | number)[]) => boolean): Array<{ node: any; path: (string | number)[] }> => {
				return findNodes(getState(), [], predicate);
			},

			filter: (predicate: (node: any, path: (string | number)[]) => boolean): Array<{ node: any; path: (string | number)[] }> => {
				return findNodes(getState(), [], predicate);
			},

			// Tree manipulation
			insert: (path: (string | number)[], node: any): void => {
				updateState((state) => {
					insertNodeAt(state, path, node);
				});
			},

			remove: (path: (string | number)[]): any | undefined => {
				let removed: any;
				updateState((state) => {
					removed = deleteNodeAt(state, path);
				});
				return removed;
			},

			move: (fromPath: (string | number)[], toPath: (string | number)[]): boolean => {
				const nodeToMove = getNodeAt(getState(), fromPath);
				if (!nodeToMove) return false;

				updateState((state) => {
					// Remove from old location
					deleteNodeAt(state, fromPath);
					// Insert at new location
					insertNodeAt(state, toPath, nodeToMove);
				});
				return true;
			},

			// Tree analysis
			depth: (): number => {
				return getDepth(getState());
			},

			size: (): number => {
				return getSize(getState());
			},

			height: (): number => {
				return getHeight(getState());
			},

			isBalanced: (): boolean => {
				return isBalanced(getState());
			},

			// Tree utilities
			clone: (): TreeCapability<T> => {
				const clonedState = cloneTree(getState());
				const newInstance = { ...instance, state: clonedState };
				return new TreeCapabilityImpl<T>().apply(newInstance);
			},

			equals: (other: TreeCapability<T>): boolean => {
				// Compare tree structures by converting both to arrays
				try {
					const thisArray = treeToArray(getState());
					const otherArray = other.toArray();
					return JSON.stringify(thisArray) === JSON.stringify(otherArray);
				} catch {
					return false;
				}
			},

			toArray: (): any[] => {
				return treeToArray(getState());
			},

			fromArray: (array: any[]): void => {
				const { node } = arrayToTree(array);
				updateState(() => node);
			},
		};
	}
}

/**
 * Pre-configured capability instances for easy use
 */
export const loggingCapability = new LoggingCapabilityImpl();
export const validationCapability = new ValidationCapabilityImpl();
export const cachingCapability = new CachingCapabilityImpl();
export const serializationCapability = new SerializationCapabilityImpl();
export const eventCapability = new EventCapabilityImpl();
export const observableCapability = new ObservableCapabilityImpl();
export const timingCapability = new TimingCapabilityImpl();
export const runnableCapability = new RunnableCapabilityImpl();
export const graphCapability = new GraphCapabilityImpl();
export const treeCapability = new TreeCapabilityImpl();
