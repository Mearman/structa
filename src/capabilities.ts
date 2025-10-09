/**
 * Core types and interfaces for the runtime enrichment system
 */

/**
 * Represents a capability that can be applied to enhance an instance at runtime
 */
export interface Capability<TInstance, TArgs = any, TReturn = any> {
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
	toJSON(): Record<string, any>;
	toString(): string;
	serialize(): string;
}

/**
 * Event handling capability for enriched instances
 */
export interface EventCapability {
	on(event: string, handler: (...args: any[]) => void): void;
	off(event: string, handler?: (...args: any[]) => void): void;
	emit(event: string, ...args: any[]): void;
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
	obj: any,
	capabilities: (keyof TCapabilities)[]
): obj is EnrichedWith<T, TCapabilities> {
	return capabilities.every((cap) => typeof obj[cap] === "function");
}
