// src/tree-structa.ts
import { Structa } from "./structa";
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
 * TreeStructa - extends Structa with hierarchical tree operations
 */
export class TreeStructa<T = unknown> extends Structa<TreeNode<T>> {
	constructor(
		kind: string,
		initial: TreeNode<T>,
		serializer?: Serialiser<TreeNode<T>>
	) {
		super(kind, initial, serializer);
	}

	/** Shallow clone preserving tree structure */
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
		const target = this.getTarget();
		this.setNodeAt(target._state, path, data);
		return target;
	}

	private setNodeAt(node: TreeNode<T>, path: TreePath, data: T): void {
		if (path.length === 0) {
			node.data = data;
			return;
		}

		const [first, ...rest] = path;
		if (typeof first === "number") {
			if (first >= node.children.length) {
				throw new Error(`Path segment ${first} out of bounds`);
			}
			this.setNodeAt(node.children[first], rest, data);
		} else {
			throw new Error("Named path segments not supported yet");
		}
	}

	/**
	 * Get data at the specified path
	 */
	getAt(path: TreePath): T | undefined {
		const node = this.getNode(path);
		return node?.data;
	}

	// ---------- Tree Structure Operations ----------

	/**
	 * Attach a child node at the specified path
	 */
	attach(path: TreePath, child: TreeNode<T>): this {
		const target = this.getTarget();
		this.attachAt(target._state, path, child);
		return target;
	}

	private attachAt(
		node: TreeNode<T>,
		path: TreePath,
		child: TreeNode<T>
	): void {
		if (path.length === 0) {
			node.children.push(child);
			return;
		}

		const [first, ...rest] = path;
		if (typeof first === "number") {
			if (first >= node.children.length) {
				throw new Error(`Path segment ${first} out of bounds`);
			}
			this.attachAt(node.children[first], rest, child);
		} else {
			throw new Error("Named path segments not supported yet");
		}
	}

	/**
	 * Detach a child node at the specified path
	 */
	detach(path: TreePath): TreeNode<T> | undefined {
		const target = this.getTarget();
		return this.detachAt(target._state, path);
	}

	private detachAt(
		node: TreeNode<T>,
		path: TreePath
	): TreeNode<T> | undefined {
		if (path.length === 1) {
			const [index] = path;
			if (typeof index === "number" && index < node.children.length) {
				return node.children.splice(index, 1)[0];
			}
			return undefined;
		}

		const [first, ...rest] = path;
		if (typeof first === "number") {
			if (first >= node.children.length) {
				return undefined;
			}
			return this.detachAt(node.children[first], rest);
		}
		return undefined;
	}

	// ---------- Tree Traversal Operations ----------

	/**
	 * Visit all nodes in the tree
	 */
	visit(visitor: TreeVisitor<T>): void {
		this.visitNode(this._state, [], visitor);
	}

	private visitNode(
		node: TreeNode<T>,
		path: TreePath,
		visitor: TreeVisitor<T>
	): void {
		visitor(node, path);
		node.children.forEach((child, index) => {
			this.visitNode(child, [...path, index], visitor);
		});
	}

	/**
	 * Find nodes matching a predicate
	 */
	find(predicate: TreePredicate<T>): { node: TreeNode<T>; path: TreePath }[] {
		const results: { node: TreeNode<T>; path: TreePath }[] = [];
		this.visit((node, path) => {
			if (predicate(node, path)) {
				results.push({ node, path });
			}
		});
		return results;
	}

	/**
	 * Find the first node matching a predicate
	 */
	findFirst(
		predicate: TreePredicate<T>
	): { node: TreeNode<T>; path: TreePath } | undefined {
		let result: { node: TreeNode<T>; path: TreePath } | undefined;
		this.visit((node, path) => {
			if (!result && predicate(node, path)) {
				result = { node, path };
			}
		});
		return result;
	}

	/**
	 * Map the tree structure
	 */
	mapTree<U>(mapper: TreeMapper<T, U>): TreeStructa<U> {
		const mappedRoot = this.mapNode(this._state, [], mapper);
		return new TreeStructa<U>(
			`${this.kind}-mapped`,
			mappedRoot,
			this._serializer as any
		);
	}

	private mapNode<U>(
		node: TreeNode<T>,
		path: TreePath,
		mapper: TreeMapper<T, U>
	): TreeNode<U> {
		const mappedData = mapper(node, path);
		const mappedChildren: TreeNode<U>[] = node.children.map(
			(child, index) => this.mapNode<U>(child, [...path, index], mapper)
		);
		return {
			data: mappedData,
			children: mappedChildren,
		};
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
		return this.getDepth(this._state);
	}

	private getDepth(node: TreeNode<T>): number {
		if (node.children.length === 0) return 1;
		return (
			1 + Math.max(...node.children.map((child) => this.getDepth(child)))
		);
	}

	/**
	 * Get the total number of nodes in the tree
	 */
	get size(): number {
		let count = 0;
		this.visit(() => count++);
		return count;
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
