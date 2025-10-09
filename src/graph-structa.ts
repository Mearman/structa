// src/graph-structa.ts
import { Structa } from "./structa";
import { enrichedStructa, EnrichedStructa } from "./enriched-structa";
import { graphCapability, GraphCapability, GraphEdge } from "./capabilities/index";

/**
 * Graph state representation with nodes and edges.
 * Uses labeled tuples for better self-documentation and type safety.
 */
export type GraphState<TNode = string, TEdge = unknown> = {
	nodes: TNode[];
	edges: Array<[from: TNode, to: TNode, data?: TEdge]>;
};

/**
 * GraphStructa - extends Structa with graph-specific operations.
 * Now uses the graph capability system internally for all functionality.
 */
export class GraphStructa<TNode = string, TEdge = unknown> extends Structa<
	GraphState<TNode, TEdge>
> {
	private _enriched: EnrichedStructa<GraphState<TNode, TEdge>, { graph: GraphCapability<TNode, TEdge> }>;

	constructor(kind: string, initial: GraphState<TNode, TEdge>) {
		super(kind, initial);
		this._enriched = enrichedStructa(this).enrich(graphCapability);
	}

	// ---------- Graph Relationships ----------

	/** Add a node to the graph */
	addNode(node: TNode): this {
		this._enriched.createProxy().graph.addNode(node);
		return this;
	}

	/** Remove a node and all its edges */
	removeNode(node: TNode): this {
		this._enriched.createProxy().graph.removeNode(node);
		return this;
	}

	/** Add an edge between two nodes */
	addEdge(from: TNode, to: TNode, data?: TEdge): this {
		this._enriched.createProxy().graph.addEdge(from, to, data);
		return this;
	}

	/** Remove an edge between two nodes */
	removeEdge(from: TNode, to: TNode): this {
		this._enriched.createProxy().graph.removeEdge(from, to);
		return this;
	}

	/** Get all neighbors of a node */
	getNeighbors(node: TNode): TNode[] {
		return this._enriched.createProxy().graph.getNeighbors(node);
	}

	/** Get outgoing neighbors of a node */
	getOutgoingNeighbors(node: TNode): TNode[] {
		return this._enriched.createProxy().graph.getOutgoingNeighbors(node);
	}

	/** Get incoming neighbors of a node */
	getIncomingNeighbors(node: TNode): TNode[] {
		return this._enriched.createProxy().graph.getIncomingNeighbors(node);
	}

	/** Check if two nodes are connected */
	hasEdge(from: TNode, to: TNode): boolean {
		return this._enriched.createProxy().graph.hasEdge(from, to);
	}

	/** Get edge data between two nodes */
	getEdgeData(from: TNode, to: TNode): TEdge | undefined {
		return this._enriched.createProxy().graph.getEdgeData(from, to);
	}

	// ---------- Path Finding ----------

	/** Breadth-First Search path finding */
	bfs(start: TNode, target: TNode): TNode[] | null {
		return this._enriched.createProxy().graph.bfs(start, target);
	}

	/** Depth-First Search path finding */
	dfs(start: TNode, target: TNode): TNode[] | null {
		return this._enriched.createProxy().graph.dfs(start, target);
	}

	/** Find all paths between two nodes */
	findAllPaths(start: TNode, target: TNode, maxDepth = 10): TNode[][] {
		return this._enriched.createProxy().graph.findAllPaths(start, target, maxDepth);
	}

	// ---------- Cycle Detection ----------

	/** Detect if the graph contains cycles */
	hasCycles(): boolean {
		return this._enriched.createProxy().graph.hasCycles();
	}

	/** Get all cycles in the graph */
	getCycles(): TNode[][] {
		return this._enriched.createProxy().graph.getCycles();
	}

	// ---------- Graph Serialization with Cycle Handling ----------

	/** Serialize graph with cycle-safe JSON handling */
	toJSON(): unknown {
		return this._enriched.createProxy().graph.toJSON();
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
			edges: (data.edges || []).map(([fromIdx, toIdx, edgeData]) =>
				[nodes[fromIdx], nodes[toIdx], edgeData] as GraphEdge<TNode, TEdge>
			),
		};

		return new GraphStructa(data.kind || "Graph", state);
	}

	/** Create a topological sort of the graph (for DAGs) */
	topologicalSort(): TNode[] | null {
		return this._enriched.createProxy().graph.topologicalSort();
	}

	/** Get graph statistics */
	getStats() {
		return this._enriched.createProxy().graph.getStats();
	}
}
