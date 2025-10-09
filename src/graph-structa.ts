// src/graph-structa.ts
import { Structa } from "./structa";

/**
 * Graph state representation with nodes and edges.
 */
export type GraphState<TNode = string, TEdge = unknown> = {
	nodes: TNode[];
	edges: Array<[TNode, TNode, TEdge?]>;
};

/**
 * GraphStructa - extends Structa with graph-specific operations.
 * Provides relationships management, path finding, cycle detection, and cycle-safe serialization.
 */
export class GraphStructa<TNode = string, TEdge = unknown> extends Structa<
	GraphState<TNode, TEdge>
> {
	constructor(kind: string, initial: GraphState<TNode, TEdge>) {
		super(kind, initial);
	}

	// ---------- Graph Relationships ----------

	/** Add a node to the graph */
	addNode(node: TNode): this {
		if (!this.state.nodes.includes(node)) {
			this.update((s) => {
				s.nodes.push(node);
			});
		}
		return this;
	}

	/** Remove a node and all its edges */
	removeNode(node: TNode): this {
		this.update((s) => {
			s.nodes = s.nodes.filter((n) => n !== node);
			s.edges = s.edges.filter(
				([from, to]) => from !== node && to !== node
			);
		});
		return this;
	}

	/** Add an edge between two nodes */
	addEdge(from: TNode, to: TNode, data?: TEdge): this {
		this.addNode(from);
		this.addNode(to);
		this.update((s) => {
			s.edges.push([from, to, data]);
		});
		return this;
	}

	/** Remove an edge between two nodes */
	removeEdge(from: TNode, to: TNode): this {
		this.update((s) => {
			s.edges = s.edges.filter(([f, t]) => !(f === from && t === to));
		});
		return this;
	}

	/** Get all neighbors of a node */
	getNeighbors(node: TNode): TNode[] {
		return this.state.edges
			.filter(([from, to]) => from === node || to === node)
			.map(([from, to]) => (from === node ? to : from));
	}

	/** Get outgoing neighbors of a node */
	getOutgoingNeighbors(node: TNode): TNode[] {
		return this.state.edges
			.filter(([from]) => from === node)
			.map(([, to]) => to);
	}

	/** Get incoming neighbors of a node */
	getIncomingNeighbors(node: TNode): TNode[] {
		return this.state.edges
			.filter(([, to]) => to === node)
			.map(([from]) => from);
	}

	/** Check if two nodes are connected */
	hasEdge(from: TNode, to: TNode): boolean {
		return this.state.edges.some(([f, t]) => f === from && t === to);
	}

	/** Get edge data between two nodes */
	getEdgeData(from: TNode, to: TNode): TEdge | undefined {
		const edge = this.state.edges.find(([f, t]) => f === from && t === to);
		return edge?.[2];
	}

	// ---------- Path Finding ----------

	/** Breadth-First Search path finding */
	bfs(start: TNode, target: TNode): TNode[] | null {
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

				for (const neighbor of this.getNeighbors(node)) {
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
	}

	/** Depth-First Search path finding */
	dfs(start: TNode, target: TNode): TNode[] | null {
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

				for (const neighbor of this.getNeighbors(node)) {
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
	}

	/** Find all paths between two nodes */
	findAllPaths(start: TNode, target: TNode, maxDepth = 10): TNode[][] {
		const paths: TNode[][] = [];
		const visited = new Set<TNode>();

		const dfs = (current: TNode, path: TNode[]) => {
			if (path.length > maxDepth) return;

			if (current === target) {
				paths.push([...path]);
				return;
			}

			visited.add(current);

			for (const neighbor of this.getNeighbors(current)) {
				if (!visited.has(neighbor)) {
					dfs(neighbor, [...path, neighbor]);
				}
			}

			visited.delete(current);
		};

		dfs(start, [start]);
		return paths;
	}

	// ---------- Cycle Detection ----------

	/** Detect if the graph contains cycles */
	hasCycles(): boolean {
		const visited = new Set<TNode>();
		const recStack = new Set<TNode>();

		const hasCycleDFS = (node: TNode): boolean => {
			if (recStack.has(node)) return true;
			if (visited.has(node)) return false;

			visited.add(node);
			recStack.add(node);

			for (const neighbor of this.getOutgoingNeighbors(node)) {
				if (hasCycleDFS(neighbor)) return true;
			}

			recStack.delete(node);
			return false;
		};

		for (const node of this.state.nodes) {
			if (!visited.has(node) && hasCycleDFS(node)) {
				return true;
			}
		}

		return false;
	}

	/** Get all cycles in the graph */
	getCycles(): TNode[][] {
		const cycles: TNode[][] = [];
		const visited = new Set<TNode>();
		const path: TNode[] = [];

		const findCycles = (node: TNode, start: TNode) => {
			visited.add(node);
			path.push(node);

			for (const neighbor of this.getOutgoingNeighbors(node)) {
				if (neighbor === start && path.length > 2) {
					cycles.push([...path, start]);
				} else if (!visited.has(neighbor)) {
					findCycles(neighbor, start);
				}
			}

			path.pop();
			visited.delete(node);
		};

		for (const node of this.state.nodes) {
			findCycles(node, node);
		}

		return cycles;
	}

	// ---------- Graph Serialization with Cycle Handling ----------

	/** Serialize graph with cycle-safe JSON handling */
	toJSON(): unknown {
		// Create a map of node references for cycle detection
		const nodeRefs = new Map<TNode, number>();
		this.state.nodes.forEach((node, index) => nodeRefs.set(node, index));

		return {
			nodes: this.state.nodes,
			edges: this.state.edges.map(([from, to, data]) => [
				nodeRefs.get(from),
				nodeRefs.get(to),
				data,
			]),
			kind: this.kind,
		};
	}

	/** Deserialize graph from cycle-safe JSON */
	static fromJSON<TNode = string, TEdge = unknown>(
		blob: unknown
	): GraphStructa<TNode, TEdge> {
		const data = blob as {
			nodes?: TNode[];
			edges?: Array<[number, number, TEdge?]>;
			kind?: string;
		};

		const nodes = data.nodes || [];
		const state: GraphState<TNode, TEdge> = {
			nodes,
			edges: (data.edges || []).map(([fromIdx, toIdx, edgeData]) => [
				nodes[fromIdx],
				nodes[toIdx],
				edgeData,
			]),
		};

		return new GraphStructa(data.kind || "Graph", state);
	}

	/** Create a topological sort of the graph (for DAGs) */
	topologicalSort(): TNode[] | null {
		if (this.hasCycles()) return null;

		const visited = new Set<TNode>();
		const temp = new Set<TNode>();
		const result: TNode[] = [];

		const visit = (node: TNode): boolean => {
			if (temp.has(node)) return false; // cycle detected
			if (visited.has(node)) return true;

			temp.add(node);

			for (const neighbor of this.getOutgoingNeighbors(node)) {
				if (!visit(neighbor)) return false;
			}

			temp.delete(node);
			visited.add(node);
			result.unshift(node);
			return true;
		};

		for (const node of this.state.nodes) {
			if (!visited.has(node) && !visit(node)) {
				return null; // cycle detected
			}
		}

		return result;
	}

	/** Get graph statistics */
	getStats() {
		const nodeCount = this.state.nodes.length;
		const edgeCount = this.state.edges.length;
		const hasCycles = this.hasCycles();
		const isDirected = this.isDirected();
		const isConnected = this.isConnected();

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
	}

	/** Check if graph is directed */
	private isDirected(): boolean {
		for (const [from, to] of this.state.edges) {
			if (!this.hasEdge(to, from)) return true;
		}
		return false;
	}

	/** Check if graph is connected */
	private isConnected(): boolean {
		if (this.state.nodes.length === 0) return true;
		const visited = new Set<TNode>();
		const stack = [this.state.nodes[0]];

		while (stack.length > 0) {
			const node = stack.pop()!;
			if (!visited.has(node)) {
				visited.add(node);
				for (const neighbor of this.getNeighbors(node)) {
					if (!visited.has(neighbor)) {
						stack.push(neighbor);
					}
				}
			}
		}

		return visited.size === this.state.nodes.length;
	}
}
