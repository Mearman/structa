import type { Capability } from "./capabilities";
import { Structa } from "./structa";

/**
 * Registry entry for a capability with its dependencies
 */
interface CapabilityEntry<TInstance, TArgs = any, TReturn = any> {
	capability: Capability<TInstance, TArgs, TReturn>;
	dependencies: string[];
}

/**
 * EnrichedStructa proxy class that wraps Structa instances with capability delegation.
 * Implements ProxyHandler for method interception and provides enrich() method for adding capabilities.
 */
export class EnrichedStructa<
	TState = Record<string, unknown>,
	TCapabilities = {}
> implements ProxyHandler<Structa<TState> & TCapabilities>
{
	private readonly target: Structa<TState>;
	private capabilities = new Map<string, CapabilityEntry<any, any, any>>();
	private capabilityInstances = new Map<string, any>();

	constructor(target: Structa<TState>) {
		this.target = target;
	}

	/**
	 * Delegate state access to the target
	 */
	get state(): Readonly<TState> {
		return this.target.state;
	}

	/**
	 * Delegate kind access to the target
	 */
	get kind(): string {
		return this.target.kind;
	}

	/**
	 * Add a capability to this enriched instance.
	 * Handles capability dependencies and method resolution.
	 */
	enrich<TNewCapabilities>(
		capability: Capability<
			EnrichedStructa<TState, TCapabilities>,
			any,
			any
		>,
		name?: string,
		dependencies: string[] = []
	): EnrichedStructa<TState, TCapabilities & TNewCapabilities> {
		const capabilityName =
			name || capability.name || `capability_${this.capabilities.size}`;

		// Check for circular dependencies
		if (this.hasCircularDependency(capabilityName, dependencies)) {
			throw new Error(
				`Circular dependency detected for capability "${capabilityName}"`
			);
		}

		// Validate that dependencies exist
		for (const dep of dependencies) {
			if (!this.capabilities.has(dep)) {
				throw new Error(`Capability "${dep}" not found`);
			}
		}

		// Store the capability
		this.capabilities.set(capabilityName, {
			capability,
			dependencies,
		});

		// Create a new enriched instance with updated type
		const enriched = new EnrichedStructa<
			TState,
			TCapabilities & TNewCapabilities
		>(this.target);
		enriched.capabilities = new Map(this.capabilities);
		enriched.capabilityInstances = new Map(this.capabilityInstances);

		return enriched;
	}

	/**
	 * Check for circular dependencies in capability graph
	 */
	private hasCircularDependency(
		capabilityName: string,
		dependencies: string[]
	): boolean {
		const visited = new Set<string>();
		const recursionStack = new Set<string>();

		const checkCycle = (name: string): boolean => {
			if (recursionStack.has(name)) return true;
			if (visited.has(name)) return false;

			visited.add(name);
			recursionStack.add(name);

			const entry = this.capabilities.get(name);
			if (entry) {
				for (const dep of entry.dependencies) {
					if (checkCycle(dep)) return true;
				}
			}

			// Also check the new dependencies
			if (name === capabilityName) {
				for (const dep of dependencies) {
					if (checkCycle(dep)) return true;
				}
			}

			recursionStack.delete(name);
			return false;
		};

		return checkCycle(capabilityName);
	}

	/**
	 * Get a capability instance, resolving dependencies as needed
	 */
	private getCapabilityInstance(name: string): any {
		if (this.capabilityInstances.has(name)) {
			return this.capabilityInstances.get(name);
		}

		const entry = this.capabilities.get(name);
		if (!entry) {
			throw new Error(`Capability "${name}" not found`);
		}

		// Resolve dependencies first
		for (const dep of entry.dependencies) {
			this.getCapabilityInstance(dep);
		}

		// Apply the capability
		const tempProxy = new Proxy(this.target, this);
		const instance = entry.capability.apply(tempProxy);
		this.capabilityInstances.set(name, instance);
		return instance;
	}

	/**
	 * Check if a method should be wrapped to preserve enrichment
	 */
	private shouldWrapMethod(prop: string | symbol): boolean {
		return typeof prop === "string" && ["set", "merge", "asImmutable", "asMutable", "produce"].includes(prop);
	}

	/**
	 * Proxy handler for get operations
	 */
	get(target: Structa<TState>, prop: string | symbol, receiver: any): any {
		// Handle symbols
		if (typeof prop === "symbol") {
			return Reflect.get(target, prop, receiver);
		}

		// Check if this is a capability access
		for (const [name] of this.capabilities) {
			if (prop === name) {
				// Return the capability instance
				return this.getCapabilityInstance(name);
			}
		}

		// Check if this is a capability method (capabilityName.methodName)
		for (const [name, entry] of this.capabilities) {
			try {
				const capabilityInstance = this.getCapabilityInstance(name);
				if (
					capabilityInstance &&
					typeof capabilityInstance[prop] === "function"
				) {
					return capabilityInstance[prop].bind(capabilityInstance);
				}
			} catch (error) {
				// If capability can't be resolved, continue to next one
				continue;
			}
		}

		// Fall back to the original target
		const value = Reflect.get(target, prop, receiver);

		// If it's a method on the target, bind it to the target
		if (typeof value === "function") {
			// Wrap methods that return Structa instances to preserve enrichment
			if (this.shouldWrapMethod(prop)) {
				return (...args: any[]) => {
					const result = value.apply(target, args);
					if (result instanceof Structa) {
						let enriched = enrichedStructa(result);
						for (const [name, entry] of this.capabilities) {
							enriched = enriched.enrich(entry.capability, name, entry.dependencies);
						}
						return enriched.createProxy();
					}
					return result;
				};
			}
			return value.bind(target);
		}

		return value;
	}

	/**
	 * Proxy handler for set operations - delegate to target
	 */
	set(
		target: Structa<TState>,
		prop: string | symbol,
		value: any,
		receiver: any
	): boolean {
		return Reflect.set(target, prop, value, receiver);
	}

	/**
	 * Proxy handler for has operations
	 */
	has(target: Structa<TState>, prop: string | symbol): boolean {
		// Check capabilities first
		if (typeof prop === "string") {
			for (const [name] of this.capabilities) {
				try {
					const capabilityInstance = this.getCapabilityInstance(name);
					if (capabilityInstance && prop in capabilityInstance) {
						return true;
					}
				} catch (error) {
					continue;
				}
			}
		}

		return Reflect.has(target, prop);
	}

	/**
	 * Proxy handler for ownKeys operations
	 */
	ownKeys(target: Structa<TState>): (string | symbol)[] {
		const keys = Reflect.ownKeys(target);

		// Add capability keys
		for (const [name] of this.capabilities) {
			try {
				const capabilityInstance = this.getCapabilityInstance(name);
				if (capabilityInstance) {
					const capabilityKeys = Object.keys(capabilityInstance);
					keys.push(...capabilityKeys);
				}
			} catch (error) {
				continue;
			}
		}

		// Remove duplicates
		return [...new Set(keys)];
	}

	/**
	 * Proxy handler for getOwnPropertyDescriptor
	 */
	getOwnPropertyDescriptor(
		target: Structa<TState>,
		prop: string | symbol
	): PropertyDescriptor | undefined {
		// Check capabilities first
		if (typeof prop === "string") {
			for (const [name] of this.capabilities) {
				try {
					const capabilityInstance = this.getCapabilityInstance(name);
					if (capabilityInstance && prop in capabilityInstance) {
						const descriptor = Object.getOwnPropertyDescriptor(
							capabilityInstance,
							prop
						);
						if (descriptor) return descriptor;
					}
				} catch (error) {
					continue;
				}
			}
		}

		return Reflect.getOwnPropertyDescriptor(target, prop);
	}

	/**
	 * Create a proxied instance of the enriched structa
	 */
	createProxy(): Structa<TState> & TCapabilities {
		return new Proxy(this.target, this) as Structa<TState> & TCapabilities;
	}
}

/**
 * Factory function to create an enriched structa instance
 */
export function enrichedStructa<TState = Record<string, unknown>>(
	target: Structa<TState>
): EnrichedStructa<TState> {
	return new EnrichedStructa(target);
}
