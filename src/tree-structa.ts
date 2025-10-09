// src/tree-structa.ts
import { Structa } from "./structa";
import { enrichedStructa, EnrichedStructa } from "./enriched-structa";
import { treeCapability, TreeCapability } from "./capabilities/index";
import type { Serialiser } from "./types";

/**
 * Tree node structure with generic data and children
 */
export interface TreeNode<T = unknown> {
	data: T;
	children: TreeNode<T>[];
}

/**
 * Path representation for tree navigation
 */
export type TreePath = (string | number)[];

/**
 * Tree visitor function type
 */
export type TreeVisitor<T, R = void> = (node: TreeNode<T>, path: TreePath) => R;

/**
 * Tree predicate function type
 */
export type TreePredicate<T> = (node: TreeNode<T>, path: TreePath) => boolean;

/**
 * Tree mapper function type
 */
export type TreeMapper<T, U> = (node: TreeNode<T>, path: TreePath) => U;

/**
 * Tree reducer function type
 */
export type TreeReducer<T, R> = (
	acc: R,
	node: TreeNode<T>,
	path: TreePath
) => R;

/**
 * TreeStructa - extends Structa with hierarchical tree operations.
 * Now uses the tree capability system internally for all functionality.
 */
export class TreeStructa<T = unknown> extends Structa<TreeNode<T>> {
	private _enriched: EnrichedStructa<TreeNode<T>, { tree: TreeCapability<T> }>;

	constructor(
		kind: string,
		initial: TreeNode<T>,
		serializer?: Serialiser<TreeNode<T>>
	) {
		super(kind, initial, serializer);
		this._enriched = enrichedStructa(this).enrich(treeCapability);
	}

	/** Clone method that preserves TreeStructa type and capabilities. */
	protected clone(): this {
		const copyState = structuredClone(this._state) as TreeNode<T>;
		const cloned = new TreeStructa<T>(
			this.kind,
			copyState,
			this._serializer
		) as unknown as this;
		// preserve immutable flag
		(cloned as any)._immutable = !!(this as any)._immutable;
		return cloned;
	}

	// ---------- Tree Navigation ----------

	/**
	 * Get a node at the specified path
	 */
	getNode(path: TreePath): TreeNode<T> | undefined {
		let current: TreeNode<T> | undefined = this._state;
		for (const segment of path) {
			if (!current) return undefined;
			if (typeof segment === "number") {
				current = current.children[segment];
			} else {
				// For named children, we'd need additional structure
				// For now, assume numeric indices only
				return undefined;
			}
		}
		return current;
	}

	/**
	 * Set data at the specified path
	 */
	setAt(path: TreePath, data: T): this {
		this._enriched.createProxy().tree.set(path, data);
		return this;
	}

	/**
	 * Get data at the specified path
	 */
	getAt(path: TreePath): T | undefined {
		return this._enriched.createProxy().tree.get(path);
	}

	// ---------- Tree Structure Operations ----------

	/**
	 * Attach a child node at the specified path
	 */
	attach(path: TreePath, child: TreeNode<T>): this {
		this._enriched.createProxy().tree.insert(path, child);
		return this;
	}

	/**
	 * Detach a child node at the specified path
	 */
	detach(path: TreePath): TreeNode<T> | undefined {
		return this._enriched.createProxy().tree.remove(path) as unknown as TreeNode<T> | undefined;
	}

	// ---------- Tree Traversal Operations ----------

	/**
	 * Visit all nodes in the tree
	 */
	visit(visitor: TreeVisitor<T>): void {
		this._enriched.createProxy().tree.traverse(visitor);
	}

	/**
	 * Find nodes matching a predicate
	 */
	find(predicate: TreePredicate<T>): { node: TreeNode<T>; path: TreePath }[] {
		return this._enriched.createProxy().tree.find(predicate);
	}

	/**
	 * Find the first node matching a predicate
	 */
	findFirst(
		predicate: TreePredicate<T>
	): { node: TreeNode<T>; path: TreePath } | undefined {
		const results = this.find(predicate);
		return results.length > 0 ? results[0] : undefined;
	}

	/**
	 * Map the tree structure
	 */
	mapTree<U>(mapper: TreeMapper<T, U>): TreeStructa<U> {
		// For mapping, we need to create a new tree by traversing and transforming
		const newRoot: TreeNode<U> = { data: mapper(this._state, []), children: [] };
		const mapChildren = (source: TreeNode<T>, target: TreeNode<U>, path: TreePath) => {
			target.children = source.children.map((child, index) => {
				const childPath = [...path, index];
				const mappedChild: TreeNode<U> = { data: mapper(child, childPath), children: [] };
				mapChildren(child, mappedChild, childPath);
				return mappedChild;
			});
		};
		mapChildren(this._state, newRoot, []);
		return new TreeStructa<U>(
			`${this.kind}-mapped`,
			newRoot,
			this._serializer as any
		);
	}

	/**
	 * Reduce the tree to a single value
	 */
	reduce<R>(reducer: TreeReducer<T, R>, initial: R): R {
		let acc = initial;
		this.visit((node, path) => {
			acc = reducer(acc, node, path);
		});
		return acc;
	}

	// ---------- Tree Serialization ----------

	/**
	 * Serialize tree to a flat structure with paths
	 */
	toFlatJSON(): Record<string, T> {
		const flat: Record<string, T> = {};
		this.visit((node, path) => {
			const pathStr = path.length === 0 ? "root" : path.join(".");
			flat[pathStr] = node.data;
		});
		return flat;
	}

	/**
	 * Deserialize from flat structure
	 */
	static fromFlatJSON<T>(
		kind: string,
		flat: Record<string, T>,
		serializer?: Serialiser<TreeNode<T>>
	): TreeStructa<T> {
		// Reconstruct tree from flat structure
		const root: TreeNode<T> = { data: flat.root, children: [] };
		const nodes = new Map<string, TreeNode<T>>();
		nodes.set("root", root);

		// Sort paths to ensure parents are created before children
		const sortedPaths = Object.keys(flat).sort();

		for (const pathStr of sortedPaths) {
			if (pathStr === "root") continue;

			const path = pathStr.split(".").map((s) => parseInt(s, 10));
			const data = flat[pathStr];
			const node: TreeNode<T> = { data, children: [] };

			// Find parent
			const parentPath = path.slice(0, -1);
			const parentPathStr =
				parentPath.length === 0 ? "root" : parentPath.join(".");
			const parent = nodes.get(parentPathStr);

			if (parent) {
				const childIndex = path[path.length - 1];
				while (parent.children.length <= childIndex) {
					parent.children.push({
						data: undefined as any,
						children: [],
					});
				}
				parent.children[childIndex] = node;
				nodes.set(pathStr, node);
			}
		}

		return new TreeStructa(kind, root, serializer);
	}

	// ---------- Tree Utilities ----------

	/**
	 * Get the depth of the tree
	 */
	get depth(): number {
		return this._enriched.createProxy().tree.depth();
	}

	/**
	 * Get the total number of nodes in the tree
	 */
	get size(): number {
		return this._enriched.createProxy().tree.size();
	}

	/**
	 * Check if the tree is empty (only root node)
	 */
	get isEmpty(): boolean {
		return this._state.children.length === 0;
	}

	/**
	 * Create a new TreeStructa with the same structure but different data type
	 */
	transformData<U>(transformer: (data: T) => U): TreeStructa<U> {
		return this.mapTree((node) => transformer(node.data));
	}

	// ---------- Static Factory Methods ----------

	/**
	 * Create a TreeStructa from a root data value
	 */
	static create<T>(kind: string, rootData: T): TreeStructa<T> {
		return new TreeStructa(kind, { data: rootData, children: [] });
	}

	/**
	 * Create a TreeStructa from an existing tree structure
	 */
	static fromTree<T>(kind: string, tree: TreeNode<T>): TreeStructa<T> {
		return new TreeStructa(kind, structuredClone(tree));
	}
}
