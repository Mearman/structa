import type { Capability } from "./capabilities";
import { EnrichedStructa, enrichedStructa } from "./enriched-structa";
import type { Structa } from "./structa";

/**
 * Condition function that determines if a capability should be auto-applied to an instance
 */
export type CapabilityCondition<TInstance> = (instance: TInstance) => boolean;

/**
 * Metadata for a registered capability
 */
export interface CapabilityMetadata<TArgs = any, TReturn = any> {
	/** Unique name for the capability */
	name: string;
	/** The capability implementation */
	capability: Capability<any, TArgs, TReturn>;
	/** Dependencies that must be satisfied before this capability can be applied */
	dependencies: string[];
	/** Optional condition for auto-enrichment */
	autoApplyCondition?: CapabilityCondition<any>;
	/** Optional description */
	description?: string;
	/** Optional tags for categorization */
	tags?: string[];
}

/**
 * Registry entry combining metadata with registration info
 */
interface RegistryEntry<TArgs = any, TReturn = any> {
	metadata: CapabilityMetadata<TArgs, TReturn>;
	registeredAt: Date;
}

/**
 * Query options for finding capabilities
 */
export interface CapabilityQuery {
	/** Filter by capability names */
	names?: string[];
	/** Filter by tags */
	tags?: string[];
	/** Filter by whether they have auto-apply conditions */
	autoApplyOnly?: boolean;
	/** Filter by dependencies */
	dependsOn?: string[];
	/** Limit results */
	limit?: number;
}

/**
 * Result of a capability discovery operation
 */
export interface CapabilityDiscoveryResult<TInstance> {
	/** Capabilities that can be applied */
	applicable: Array<CapabilityMetadata<TInstance>>;
	/** Capabilities that cannot be applied due to missing dependencies */
	blocked: Array<{
		capability: CapabilityMetadata<TInstance>;
		missingDependencies: string[];
	}>;
	/** Capabilities that were filtered out by conditions */
	filtered: Array<CapabilityMetadata<TInstance>>;
}

/**
 * Global registry for managing capabilities with auto-enrichment support
 */
export class CapabilityRegistry {
	private static instance: CapabilityRegistry;
	private registry = new Map<string, RegistryEntry<any, any>>();

	/**
	 * Get the global singleton instance
	 */
	static getInstance(): CapabilityRegistry {
		if (!CapabilityRegistry.instance) {
			CapabilityRegistry.instance = new CapabilityRegistry();
		}
		return CapabilityRegistry.instance;
	}

	/**
	 * Register a capability in the global registry
	 */
	register<TArgs = any, TReturn = any>(
		metadata: CapabilityMetadata<TArgs, TReturn>
	): this {
		if (this.registry.has(metadata.name)) {
			throw new Error(
				`Capability "${metadata.name}" is already registered`
			);
		}

		// Validate dependencies exist (they can be registered later)
		this.registry.set(metadata.name, {
			metadata,
			registeredAt: new Date(),
		});

		return this;
	}

	/**
	 * Unregister a capability
	 */
	unregister(name: string): boolean {
		return this.registry.delete(name);
	}

	/**
	 * Get a registered capability by name
	 */
	get<TArgs = any, TReturn = any>(
		name: string
	): CapabilityMetadata<TArgs, TReturn> | undefined {
		const entry = this.registry.get(name);
		return entry?.metadata;
	}

	/**
	 * Check if a capability is registered
	 */
	has(name: string): boolean {
		return this.registry.has(name);
	}

	/**
	 * List all registered capabilities matching query criteria
	 */
	list(query: CapabilityQuery = {}): Array<CapabilityMetadata<any>> {
		let entries = Array.from(this.registry.values());

		if (query.names?.length) {
			entries = entries.filter((entry) =>
				query.names!.includes(entry.metadata.name)
			);
		}

		if (query.tags?.length) {
			entries = entries.filter((entry) =>
				entry.metadata.tags?.some((tag: string) =>
					query.tags!.includes(tag)
				)
			);
		}

		if (query.autoApplyOnly) {
			entries = entries.filter(
				(entry) => !!entry.metadata.autoApplyCondition
			);
		}

		if (query.dependsOn?.length) {
			entries = entries.filter((entry) =>
				query.dependsOn!.some((dep: string) =>
					entry.metadata.dependencies.includes(dep)
				)
			);
		}

		const results = entries.map((entry) => entry.metadata);

		if (query.limit) {
			results.splice(query.limit);
		}

		return results;
	}

	/**
	 * Discover capabilities that can be applied to an instance
	 */
	discover<TInstance>(
		instance: TInstance,
		query: CapabilityQuery = {}
	): CapabilityDiscoveryResult<TInstance> {
		const allCapabilities = this.list(query);
		const applicable: Array<CapabilityMetadata<TInstance>> = [];
		const blocked: Array<{
			capability: CapabilityMetadata<TInstance>;
			missingDependencies: string[];
		}> = [];
		const filtered: Array<CapabilityMetadata<TInstance>> = [];

		for (const capability of allCapabilities) {
			// Check auto-apply condition if present
			if (capability.autoApplyCondition) {
				try {
					if (!capability.autoApplyCondition(instance)) {
						filtered.push(capability);
						continue;
					}
				} catch (error) {
					// Condition evaluation failed, skip this capability
					filtered.push(capability);
					continue;
				}
			}

			// Check dependencies
			const missingDeps = capability.dependencies.filter(
				(dep) => !this.has(dep)
			);
			if (missingDeps.length > 0) {
				blocked.push({
					capability,
					missingDependencies: missingDeps,
				});
				continue;
			}

			applicable.push(capability);
		}

		return { applicable, blocked, filtered };
	}

	/**
	 * Auto-enrich a Structa instance with applicable capabilities
	 */
	autoEnrich<TState>(
		instance: Structa<TState>,
		query: CapabilityQuery = {}
	): EnrichedStructa<TState, any> {
		const discovery = this.discover(instance, {
			...query,
			autoApplyOnly: true,
		});
		const enriched = enrichedStructa(instance);

		// Apply capabilities in dependency order
		const applied = new Set<string>();
		const toApply = [...discovery.applicable];

		while (toApply.length > 0) {
			const applicableNow = toApply.filter((cap) =>
				cap.dependencies.every((dep) => applied.has(dep))
			);

			if (applicableNow.length === 0) {
				// Circular dependency or missing deps - skip remaining
				break;
			}

			for (const capability of applicableNow) {
				enriched.enrich(
					capability.capability,
					capability.name,
					capability.dependencies
				);
				applied.add(capability.name);
				toApply.splice(toApply.indexOf(capability), 1);
			}
		}

		return enriched;
	}

	/**
	 * Manually enrich a Structa instance with specific capabilities
	 */
	enrichWith<TState, TCapabilities = {}>(
		instance: Structa<TState>,
		capabilityNames: string[]
	): EnrichedStructa<TState, TCapabilities> {
		const enriched = enrichedStructa(instance);

		// Validate all capabilities exist
		const missing = capabilityNames.filter((name) => !this.has(name));
		if (missing.length > 0) {
			throw new Error(`Capabilities not found: ${missing.join(", ")}`);
		}

		// Apply in dependency order
		const applied = new Set<string>();
		const toApply = capabilityNames.map((name) => this.get(name)!);

		while (toApply.length > 0) {
			const applicableNow = toApply.filter((cap) =>
				cap.dependencies.every((dep) => applied.has(dep))
			);

			if (applicableNow.length === 0) {
				throw new Error(
					`Circular dependency detected in capabilities: ${toApply
						.map((c) => c.name)
						.join(", ")}`
				);
			}

			for (const capability of applicableNow) {
				enriched.enrich(
					capability.capability,
					capability.name,
					capability.dependencies
				);
				applied.add(capability.name);
				toApply.splice(toApply.indexOf(capability), 1);
			}
		}

		return enriched as EnrichedStructa<TState, TCapabilities>;
	}

	/**
	 * Get statistics about the registry
	 */
	getStats() {
		const entries = Array.from(this.registry.values());
		const autoApplyCapabilities = entries.filter(
			(e) => e.metadata.autoApplyCondition
		);
		const taggedCapabilities = entries.filter(
			(e) => e.metadata.tags?.length
		);

		return {
			totalCapabilities: entries.length,
			autoApplyCapabilities: autoApplyCapabilities.length,
			taggedCapabilities: taggedCapabilities.length,
			oldestRegistration:
				entries.length > 0
					? new Date(
							Math.min(
								...entries.map((e) => e.registeredAt.getTime())
							)
					  )
					: null,
			newestRegistration:
				entries.length > 0
					? new Date(
							Math.max(
								...entries.map((e) => e.registeredAt.getTime())
							)
					  )
					: null,
		};
	}

	/**
	 * Clear all registered capabilities
	 */
	clear(): void {
		this.registry.clear();
	}
}

/**
 * Global instance accessor
 */
export const capabilityRegistry = CapabilityRegistry.getInstance();
