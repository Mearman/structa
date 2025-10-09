// src/structa.ts
import { capabilityRegistry } from "./capability-registry";
import { EnrichedStructa, enrichedStructa } from "./enriched-structa";
import { runnableCapability, RunnableCapability } from "./capabilities/index";
import type { Immutable, Serialiser, StructaState, StateByKind, StateTransition, TransitionRegistry, StructaStatusState } from "./types";
import {
	transitionToImmutable,
	transitionToMutable,
	transitionToBuilding,
	finalizeBuilding,
	cancelBuilding,
	stageChange,
	getEffectiveData,
	canMutate,
	isReadOnly
} from "./state-transitions";

/**
 * Deep immutability helper that uses Proxy to actively prevent mutations.
 * Throws errors on any attempt to modify, regardless of strict mode.
 */
function deepImmutable<T>(obj: T, path = "state"): Immutable<T> {
	// Handle primitives and null
	if (obj === null || typeof obj !== "object") {
		return obj as Immutable<T>;
	}

	// Deep freeze recursively to prevent modifications
	const deepFreeze = (o: any, p: string): any => {
		if (o === null || typeof o !== "object" || Object.isFrozen(o)) {
			return o;
		}

		// Freeze this level
		Object.freeze(o);

		// Recursively freeze nested objects/arrays
		Object.keys(o).forEach((key) => {
			const value = o[key];
			if (value !== null && typeof value === "object") {
				deepFreeze(value, `${p}.${key}`);
			}
		});

		return o;
	};

	// Deep freeze first
	deepFreeze(obj, path);

	// Wrap in proxy to throw descriptive errors
	return new Proxy(obj, {
		set(_target, prop) {
			throw new TypeError(
				`Cannot assign to read-only property '${String(
					prop
				)}' of ${path}`
			);
		},
		deleteProperty(_target, prop) {
			throw new TypeError(
				`Cannot delete read-only property '${String(prop)}' of ${path}`
			);
		},
		defineProperty(_target, prop) {
			throw new TypeError(
				`Cannot define property '${String(prop)}' on read-only ${path}`
			);
		},
	}) as Immutable<T>;
}

/**
 * Default JSON serializer using structuredClone for parsing.
 */
export const defaultSerializer = <TState>(): Serialiser<TState> => ({
	toJSON: (state: Readonly<TState>) => JSON.parse(JSON.stringify(state)),
	fromJSON: (blob: unknown) => structuredClone(blob) as TState,
});

/**
 * Structa — universal composable unit with core functionality.
 * Provides state management, immutability, and multiple construction patterns.
 */
export class Structa<TState = Record<string, unknown>> {
	public readonly kind: string;
	protected _state: TState;
	/** When true this instance prefers immutable operations (operations return clones) */
	protected _immutable?: boolean;
	protected _serializer: Serialiser<TState>;
	/** Discriminated union status for type-safe state transitions */
	protected _statusState: StructaStatusState<TState>;



	constructor(
		kind: string,
		initial: TState,
		serializer?: Serialiser<TState>
	) {
		this.kind = kind;
		this._state = initial;
		this._serializer = serializer ?? defaultSerializer<TState>();
		// Initialize with mutable status by default
		this._statusState = { status: 'mutable', data: initial };
	}

	/** Create a shallow clone of this instance. */
	protected clone(): this {
		const copyState = structuredClone(this._state) as TState;
		const cloned = new Structa<TState>(
			this.kind,
			copyState,
			this._serializer
		) as unknown as this;
		// preserve immutable flag
		(cloned as any)._immutable = !!(this as any)._immutable;
		// preserve status state
		(cloned as any)._statusState = structuredClone(this._statusState);
		return cloned;
	}

	/** Decide whether operations should produce a new instance or mutate this one. */
	protected isImmutable(): boolean {
		return !!this._immutable;
	}

	/** Return either this instance or a cloned target depending on mutability. */
	protected getTarget(): this {
		return this.isImmutable() ? this.clone() : (this as this);
	}

	/** Universal transform that sets a single property and respects immutable mode. */
	transform<K extends keyof TState>(
		key: K,
		value: TState[K],
		forceImmutable?: boolean
	): this {
		const shouldClone = forceImmutable ?? this.isImmutable();
		if (shouldClone) {
			const t = this.clone();
			t.update((s) => {
				(s as any)[key as string] = value;
			});
			return t;
		}

		this.update((s) => {
			(s as any)[key as string] = value;
		});
		return this;
	}

	/** Produce pattern: clone, allow imperative edits on the clone, return clone. */
	produce(fn: (draft: this) => void): this {
		const draft = this.clone();
		fn(draft);
		return draft;
	}

	/** Switch to explicit immutable mode on a clone and return it. */
	asImmutable(): this {
		const c = this.clone();
		(c as any)._immutable = true;
		return c;
	}

	/** Switch to explicit mutable mode on a clone and return it. */
	asMutable(): this {
		const c = this.clone();
		(c as any)._immutable = false;
		return c;
	}

	get state(): Readonly<TState> {
		return this._state;
	}

	/** Core mutable update (copy-on-write). */
	update(edit: (draft: TState) => void): this {
		// structuredClone preserves TState in TS; no assertions required
		const clone: TState = structuredClone(this._state);
		edit(clone);
		this._state = clone;
		return this;
	}

	/** Immutable snapshot (Builder finalise). */
	build(): Immutable<TState> {
		const snap: TState = structuredClone(this._state);
		return deepImmutable(snap);
	}

	// ---------- Fluent Pattern ----------
	get fluent() {
		const self = this;
		return {
			with<K extends keyof TState>(k: K, v: TState[K]) {
				self.update((s) => {
					s[k] = v;
				});
				return this;
			},
			done(): Structa<TState> {
				return self;
			},
		};
	}

	/** Alias for fluent.with - set a single property value. */
	set<K extends keyof TState>(k: K, v: TState[K]): this {
		return this.transform(k, v);
	}

	// ---------- Builder Pattern ----------
	get builder() {
		const self = this;
		let staged: TState = structuredClone(self._state);
		return {
			with(patch: Partial<TState>) {
				staged = { ...staged, ...patch };
				return this;
			},
			build(): Immutable<TState> {
				return deepImmutable(staged);
			},
		};
	}

	/** Alias for builder pattern - merge partial state and return immutable snapshot. */
	merge(patch: Partial<TState>): Immutable<TState> {
		const merged = { ...structuredClone(this._state), ...patch };
		return deepImmutable(merged);
	}

	// ---------- Discriminated Union Status Methods ----------

	/** Get the current discriminated union status state */
	get statusState(): StructaStatusState<TState> {
		return this._statusState;
	}

	/** Check if the current status allows mutations */
	canMutate(): boolean {
		return canMutate(this._statusState);
	}

	/** Check if the current status is read-only */
	isReadOnly(): boolean {
		return isReadOnly(this._statusState);
	}

	/** Transition to immutable status (type-safe) */
	asImmutableDiscriminated(): this {
		this._statusState = transitionToImmutable(this._statusState);
		return this;
	}

	/** Transition to mutable status (type-safe) */
	asMutableDiscriminated(): this {
		this._statusState = transitionToMutable(this._statusState);
		return this;
	}

	/** Transition to building status (type-safe) */
	asBuilding(): this {
		this._statusState = transitionToBuilding(this._statusState);
		return this;
	}

	/** Stage a change in building mode (type-safe) */
	stageChange<K extends keyof TState>(key: K, value: TState[K]): this {
		this._statusState = stageChange(this._statusState, key, value);
		return this;
	}

	/** Finalize building changes and return to mutable (type-safe) */
	finalizeBuilding(): this {
		this._statusState = finalizeBuilding(this._statusState);
		// Update the actual state with the effective data
		this._state = getEffectiveData(this._statusState);
		return this;
	}

	/** Cancel building changes and return to mutable (type-safe) */
	cancelBuilding(): this {
		this._statusState = cancelBuilding(this._statusState);
		return this;
	}

	/** Get effective data including any staged building changes */
	getEffectiveData(): TState {
		return getEffectiveData(this._statusState);
	}

	// ---------- Enrichment Pattern ----------

	/** Create an enriched version of this Structa instance. */
	enrich(): EnrichedStructa<TState> {
		return enrichedStructa(this);
	}

	/** Auto-enrich this Structa instance using the global CapabilityRegistry. */
	autoEnrich(): EnrichedStructa<TState, any> {
		return capabilityRegistry.autoEnrich(this);
	}

	// ---------- Factory Pattern ----------
	get factory() {
		const self = this;
		return {
			clone(patch?: Partial<TState>): Structa<TState> {
				const next: TState = {
					...structuredClone(self._state),
					...(patch ?? {}),
				};
				return new Structa<TState>(self.kind, next, self._serializer);
			},
			fork(patch?: Partial<TState>): Structa<TState> {
				return this.clone(patch);
			},
		};
	}

	// ---------- Declarative Pattern ----------
	declarative(serializer?: Serialiser<TState>) {
		const self = this;
		const ser = serializer ?? self._serializer;
		return {
			toJSON(): unknown {
				return ser.toJSON(self.state);
			},
			fromJSON(blob: unknown): Structa<TState> {
				const next = ser.fromJSON(blob);
				return new Structa<TState>(self.kind, next, ser);
			},
		};
	}

	// ---- Serialised construction helpers ----
	static fromSerialised<TState>(
		kind: string,
		blob: unknown,
		serializer?: Serialiser<TState>
	): Structa<TState> {
		const ser = serializer ?? defaultSerializer<TState>();
		const state = ser.fromJSON(blob);
		return new Structa<TState>(kind, state, ser);
	}

	rehydrate(blob: unknown, serializer?: Serialiser<TState>): this {
		const ser = serializer ?? this._serializer;
		const next = ser.fromJSON(blob);
		this._state = next;
		return this;
	}

	// ---- Tiny convenience factory ----
	static of<TState>(
		kind: string,
		initial: TState,
		serializer?: Serialiser<TState>
	): Structa<TState> {
		return new Structa(kind, initial, serializer);
	}
}

/**
 * RunnableStructa — extends Structa with enhanced execution capabilities.
 * Now uses the runnable capability system internally for all functionality.
 */
export class RunnableStructa<
	TState = Record<string, unknown>,
	TIn = unknown,
	TOut = unknown
> extends Structa<TState> {
	private _enriched: EnrichedStructa<TState, { runnable: RunnableCapability<TIn, TOut> }>;

	constructor(
		kind: string,
		initial: TState,
		runner?: (input: TIn, state: Readonly<TState>) => Promise<TOut> | TOut,
		serializer?: Serialiser<TState>
	) {
		super(kind, initial, serializer);
		this._enriched = enrichedStructa(this).enrich(runnableCapability);
		if (runner) {
			this._enriched.createProxy().runnable.withRunner(runner);
		}
	}

	/** Clone method that preserves RunnableStructa type and capabilities. */
	protected clone(): this {
		const copyState = structuredClone(this._state) as TState;
		const cloned = new RunnableStructa<TState, TIn, TOut>(
			this.kind,
			copyState,
			undefined, // Runner will be copied via capability
			this._serializer
		) as unknown as this;
		// preserve immutable flag
		(cloned as any)._immutable = !!(this as any)._immutable;
		return cloned;
	}

	/** Create a new RunnableStructa with a runner function. */
	withRunner(
		runner: (input: TIn, state: Readonly<TState>) => Promise<TOut> | TOut
	): RunnableStructa<TState, TIn, TOut> {
		const cloned = this.clone() as RunnableStructa<TState, TIn, TOut>;
		cloned._enriched.createProxy().runnable.withRunner(runner);
		return cloned;
	}

	/** Enhanced run method with error context. */
	run(input: TIn): Promise<TOut> | TOut {
		return this._enriched.createProxy().runnable.run(input);
	}

	/**
	 * Compose this RunnableStructa with another Runnable, creating a pipeline with error handling.
	 * Errors from the first step are caught and can be handled by an optional error handler.
	 */
	pipeWithErrorHandling<UOut>(
		next: RunnableStructa<unknown, TOut, UOut>,
		errorHandler?: (error: Error, input: TIn) => Promise<UOut> | UOut
	): RunnableStructa<{}, TIn, UOut> {
		const composed = new RunnableStructa<{}, TIn, UOut>(
			`${this.kind}|>${next.kind}`,
			{}
		);
		const pipeline = this._enriched.createProxy().runnable.pipeWithErrorHandling(
			next._enriched.createProxy().runnable,
			errorHandler
		);
		composed._enriched.createProxy().runnable = pipeline;
		return composed;
	}

	/**
	 * Compose this RunnableStructa with multiple Runnable stages using variadic tuples.
	 * Creates a pipeline that processes input through all stages sequentially.
	 */
	pipeAll<TStages extends readonly RunnableStructa<any, any, any>[]>(
		...stages: TStages
	): RunnableStructa<{}, TIn, any> {
		const stageNames = [this.kind, ...stages.map(s => s.kind)].join('|>');
		const composed = new RunnableStructa<{}, TIn, any>(
			stageNames,
			{}
		);
		const pipeline = this._enriched.createProxy().runnable.pipeAll(
			...stages.map(s => s._enriched.createProxy().runnable)
		);
		composed._enriched.createProxy().runnable = pipeline;
		return composed;
	}

	/**
	 * Create a retry-enabled version of this RunnableStructa.
	 */
	withRetry(
		maxRetries: number,
		delayMs: number = 0,
		backoffMultiplier: number = 1
	): RunnableStructa<TState, TIn, TOut> {
		const proxy = this._enriched.createProxy() as any;
		if (!proxy.runnable._runners.has(this)) {
			throw new Error(
				`Cannot add retry to RunnableStructa "${this.kind}" without a runner. Use withRunner() first.`
			);
		}

		const self = this;
		let currentDelay = delayMs;

		const retryRunner = async (input: TIn): Promise<TOut> => {
			let lastError: Error;

			for (let attempt = 0; attempt <= maxRetries; attempt++) {
				try {
					return await self.run(input);
				} catch (error) {
					lastError = error as Error;

					if (attempt < maxRetries) {
						if (currentDelay > 0) {
							await new Promise((resolve) =>
								setTimeout(resolve, currentDelay)
							);
						}
						currentDelay *= backoffMultiplier;
					}
				}
			}

			throw new Error(
				`RunnableStructa "${self.kind}" failed after ${
					maxRetries + 1
				} attempts: ${lastError!.message}`
			);
		};

		return new RunnableStructa<TState, TIn, TOut>(
			`${this.kind}(retry:${maxRetries})`,
			this._state,
			retryRunner,
			this._serializer
		);
	}

	/**
	 * Create a timeout-enabled version of this RunnableStructa.
	 */
	withTimeout(timeoutMs: number): RunnableStructa<TState, TIn, TOut> {
		const proxy = this._enriched.createProxy() as any;
		if (!proxy.runnable._runners.has(this)) {
			throw new Error(
				`Cannot add timeout to RunnableStructa "${this.kind}" without a runner. Use withRunner() first.`
			);
		}

		const self = this;
		const timeoutRunner = async (input: TIn): Promise<TOut> => {
			const timeoutPromise = new Promise<never>((_, reject) => {
				setTimeout(() => {
					reject(
						new Error(
							`RunnableStructa "${self.kind}" timed out after ${timeoutMs}ms`
						)
					);
				}, timeoutMs);
			});

			return await Promise.race([self.run(input), timeoutPromise]);
		};

		return new RunnableStructa<TState, TIn, TOut>(
			`${this.kind}(timeout:${timeoutMs}ms)`,
			this._state,
			timeoutRunner,
			this._serializer
		);
	}
}

/**
 * TypedStructa - extends Structa with discriminated union support for type-safe state transitions
 */
export class TypedStructa<T extends StructaState> extends Structa<T> {
	/**
	 * Type-safe transition method that ensures the transition function matches the state's kind
	 */
	transition(transitionFn: StateTransition<T>): TypedStructa<T> {
		const newState = transitionFn(this._state);
		const cloned = new TypedStructa<T>(this.kind, newState, this._serializer);
		cloned._immutable = this._immutable;
		return cloned;
	}

	/**
	 * Get the current state with proper typing
	 */
	getTypedState(): T {
		return this._state;
	}

	/**
	 * Check if the state is of a specific kind
	 */
	isKind<K extends StructaState["kind"]>(kind: K): this is TypedStructa<StateByKind<K>> {
		return this._state.kind === kind;
	}

	/**
	 * Apply a transition from a registry
	 */
	applyTransition(registry: TransitionRegistry, transitionName: string): TypedStructa<T> {
		const { applyTransition } = require("./state-transitions");
		const newState = applyTransition(registry, this._state, transitionName);
		const cloned = new TypedStructa<T>(this.kind, newState, this._serializer);
		cloned._immutable = this._immutable;
		return cloned;
	}
}
