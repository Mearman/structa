import { Capability, TreeCapability } from "./core";

/**
 * Tree capability implementation for hierarchical tree operations on enriched instances
 */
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

// Export a singleton instance for convenience
export const treeCapability = new TreeCapabilityImpl();