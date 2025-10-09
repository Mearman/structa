import { Capability, GraphCapability, GraphEdge, CapabilityCompatibleInstance } from "./core";

/**
 * Graph state structure that capabilities expect
 */
export type GraphState<TNode = string, TEdge = unknown> = {
	nodes: TNode[];
	edges: Array<[from: TNode, to: TNode, data?: TEdge]>;
};

/**
 * Graph capability implementation for graph operations on enriched instances
 */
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
		const updateState = (updater: (draft: GraphState<TNode, TEdge>) => void) => {
			if (typeof instance.update === 'function') {
				instance.update(updater);
			} else {
				// Fallback for instances without update method
				updater(instance.state as GraphState<TNode, TEdge>);
			}
		};

		return {
			// Node and edge management
			addNode: (node: TNode): void => {
				const state = getState();
				if (!state.nodes.includes(node)) {
					updateState((s) => {
						s.nodes.push(node);
					});
				}
			},

			removeNode: (node: TNode): void => {
				updateState((s) => {
					s.nodes = s.nodes.filter((n) => n !== node);
					s.edges = s.edges.filter(([from, to]) => from !== node && to !== node);
				});
			},

			addEdge: (from: TNode, to: TNode, data?: TEdge): void => {
				this.apply(instance).addNode(from);
				this.apply(instance).addNode(to);
				updateState((s) => {
					s.edges.push([from, to, data] as GraphEdge<TNode, TEdge>);
				});
			},

			removeEdge: (from: TNode, to: TNode): void => {
				updateState((s) => {
					s.edges = s.edges.filter(([f, t]) => !(f === from && t === to));
				});
			},

			// Graph queries
			getNeighbors: (node: TNode): TNode[] => {
				const state = getState();
				return state.edges
					.filter(([from, to]: GraphEdge<TNode, TEdge>) => from === node || to === node)
					.map(([from, to]: GraphEdge<TNode, TEdge>) => (from === node ? to : from));
			},

			getOutgoingNeighbors: (node: TNode): TNode[] => {
				const state = getState();
				return state.edges
					.filter(([from]: GraphEdge<TNode, TEdge>) => from === node)
					.map(([, to]: GraphEdge<TNode, TEdge>) => to);
			},

			getIncomingNeighbors: (node: TNode): TNode[] => {
				const state = getState();
				return state.edges
					.filter(([, to]: GraphEdge<TNode, TEdge>) => to === node)
					.map(([from]: GraphEdge<TNode, TEdge>) => from);
			},

			hasEdge: (from: TNode, to: TNode): boolean => {
				const state = getState();
				return state.edges.some(([f, t]: GraphEdge<TNode, TEdge>) => f === from && t === to);
			},

			getEdgeData: (from: TNode, to: TNode): TEdge | undefined => {
				const state = getState();
				const edge = state.edges.find(([f, t]: GraphEdge<TNode, TEdge>) => f === from && t === to);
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
					edges: state.edges.map(([from, to, data]: GraphEdge<TNode, TEdge>) => [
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
					edges: (data.edges || []).map(([fromIdx, toIdx, edgeData]: [number, number, TEdge?]) =>
						[nodes[fromIdx], nodes[toIdx], edgeData] as GraphEdge<TNode, TEdge>
					),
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

// Export a singleton instance for convenience
export const graphCapability = new GraphCapabilityImpl();