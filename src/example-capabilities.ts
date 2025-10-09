import type {
	Capability,
	EventCapability,
	LoggingCapability,
	SerializationCapability,
	ValidationCapability,
} from "./capabilities";

/**
 * Example capability implementations for common use cases
 */

/**
 * Logging capability implementation
 */
export class LoggingCapabilityImpl
	implements Capability<any, void, LoggingCapability>
{
	readonly name = "logging";

	apply(instance: any): LoggingCapability {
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
	implements Capability<any, void, ValidationCapability>
{
	readonly name = "validation";

	private validators = new Map<string, (value: any) => string | null>();

	/**
	 * Add a validation rule
	 */
	addValidator(key: string, validator: (value: any) => string | null): this {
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

	apply(instance: any): ValidationCapability {
		const self = this;
		const getValidationErrors = (): string[] => {
			const errors: string[] = [];
			const state = instance.state || instance;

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
	set(key: string, value: any, ttl?: number): void;
	get<T = any>(key: string): T | undefined;
	has(key: string): boolean;
	delete(key: string): boolean;
	clear(): void;
	size(): number;
}

export class CachingCapabilityImpl
	implements Capability<any, void, CachingCapability>
{
	readonly name = "caching";

	private cache = new Map<string, { value: any; expires?: number }>();

	apply(instance: any): CachingCapability {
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
	implements Capability<any, void, SerializationCapability>
{
	readonly name = "serialization";

	apply(instance: any): SerializationCapability {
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
	implements Capability<any, void, EventCapability>
{
	readonly name = "events";

	private events = new Map<string, Set<(...args: any[]) => void>>();

	apply(instance: any): EventCapability {
		const self = this;
		return {
			on: (event: string, handler: (...args: any[]) => void): void => {
				if (!self.events.has(event)) {
					self.events.set(event, new Set());
				}
				self.events.get(event)!.add(handler);
			},
			off: (event: string, handler?: (...args: any[]) => void): void => {
				if (!self.events.has(event)) return;

				if (handler) {
					self.events.get(event)!.delete(handler);
				} else {
					self.events.delete(event);
				}
			},
			emit: (event: string, ...args: any[]): void => {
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
	subscribe(callback: (newState: any, oldState: any) => void): () => void;
	notify(): void;
}

export class ObservableCapabilityImpl
	implements Capability<any, void, ObservableCapability>
{
	readonly name = "observable";

	private subscribers = new Set<(newState: any, oldState: any) => void>();
	private lastState: any;

	apply(instance: any): ObservableCapability {
		const self = this;
		return {
			subscribe: (
				callback: (newState: any, oldState: any) => void
			): (() => void) => {
				self.subscribers.add(callback);
				return () => self.subscribers.delete(callback);
			},
			notify: (): void => {
				const currentState = instance.state || instance;
				if (self.lastState !== currentState) {
					for (const subscriber of self.subscribers) {
						try {
							subscriber(currentState, self.lastState);
						} catch (error) {
							console.error(
								"Observable subscriber error:",
								error
							);
						}
					}
					self.lastState = currentState;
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
	implements Capability<any, void, TimingCapability>
{
	readonly name = "timing";

	private timers = new Map<string, number>();

	apply(instance: any): TimingCapability {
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
 * Pre-configured capability instances for easy use
 */
export const loggingCapability = new LoggingCapabilityImpl();
export const validationCapability = new ValidationCapabilityImpl();
export const cachingCapability = new CachingCapabilityImpl();
export const serializationCapability = new SerializationCapabilityImpl();
export const eventCapability = new EventCapabilityImpl();
export const observableCapability = new ObservableCapabilityImpl();
export const timingCapability = new TimingCapabilityImpl();
