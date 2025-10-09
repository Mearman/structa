// src/structu.ts
import type { Immutable, Runnable, Serialiser } from "./types";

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
				`Cannot assign to read-only property '${String(prop)}' of ${path}`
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
 * AbstractStructa — domain-agnostic base with all patterns as methods.
 * Subclasses inherit fluent, builder, factory, declarative, and pipeline.
 */
export abstract class AbstractStructa<TState, TIn = unknown, TOut = unknown> {
	public readonly kind: string;
	protected _state: TState;
	protected _runner?: (input: TIn) => Promise<TOut> | TOut;
	protected _serializer: Serialiser<TState>;

	constructor(kind: string, initial: TState, serializer?: Serialiser<TState>) {
		this.kind = kind;
		this._state = initial;
		this._serializer = serializer ?? defaultSerializer<TState>();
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
			done(): AbstractStructa<TState, TIn, TOut> {
				return self;
			},
		};
	}

	/** Alias for fluent.with - set a single property value. */
	set<K extends keyof TState>(k: K, v: TState[K]): this {
		this.update((s) => {
			s[k] = v;
		});
		return this;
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

	// ---------- Factory Pattern ----------
	/**
	 * Returns a light factory with clone/fork methods.
	 * Default implementation produces a new `Structa` instance.
	 * Subclasses can override by shadowing this getter if needed.
	 */
	get factory() {
		const self = this;
		return {
			clone(patch?: Partial<TState>): Structa<TState, TIn, TOut> {
				const next: TState = {
					...structuredClone(self._state),
					...(patch ?? {}),
				};
				return new Structa<TState, TIn, TOut>(
					self.kind,
					next,
					self._runner,
					self._serializer
				);
			},
			fork(patch?: Partial<TState>): Structa<TState, TIn, TOut> {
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
			fromJSON(blob: unknown): Structa<TState, TIn, TOut> {
				const next = ser.fromJSON(blob);
				return new Structa<TState, TIn, TOut>(
					self.kind,
					next,
					self._runner,
					ser
				);
			},
		};
	}

	// ---------- Pipeline / Compositional Pattern ----------
	/**
	 * Compose `this` (must be Runnable) with `next` (Runnable) to create a pipeline.
	 * The returned Structa is Runnable from `TIn` to `UOut`.
	 */
	pipe<UOut>(
		next: AbstractStructa<unknown, TOut, UOut> & Runnable<TOut, UOut>
	): Structa<{}, TIn, UOut> & Runnable<TIn, UOut> {
		const self = this as AbstractStructa<TState, TIn, TOut> &
			Runnable<TIn, TOut>;
		const composed = new Structa<{}, TIn, UOut>(
			`${self.kind}|>${next.kind}`,
			{},
			async (input: TIn, _state: Readonly<{}>) => {
				const mid = await self.run(input);
				return next.run(mid);
			}
		);
		// composed is Runnable by construction
		return composed;
	}

	// Optional execution hook for Runnable units
	run?(input: TIn): Promise<TOut> | TOut;
}

/**
 * Structa — concrete, directly usable class (no subclassing required).
 * Adds runner support and convenience static constructors.
 */
export class Structa<
		TState = Record<string, unknown>,
		TIn = unknown,
		TOut = unknown
	>
	extends AbstractStructa<TState, TIn, TOut>
	implements Runnable<TIn, TOut>
{
	constructor(
		kind: string,
		initial: TState,
		runner?: (input: TIn, state: Readonly<TState>) => Promise<TOut> | TOut,
		serializer?: Serialiser<TState>
	) {
		super(kind, initial, serializer);
		if (runner) {
			this._runner = (input: TIn) => runner(input, this.state);
			this.run = this._runner;
		}
	}

	run(input: TIn): Promise<TOut> | TOut {
		if (!this._runner) {
			throw new Error(`Structa "${this.kind}" has no runner`);
		}
		return this._runner(input);
	}

	// ---- Serialised construction helpers ----
	static fromSerialised<TState, TIn = unknown, TOut = unknown>(
		kind: string,
		blob: unknown,
		serializer?: Serialiser<TState>
	): Structa<TState, TIn, TOut> {
		const ser = serializer ?? defaultSerializer<TState>();
		const state = ser.fromJSON(blob);
		return new Structa<TState, TIn, TOut>(kind, state, undefined, ser);
	}

	rehydrate(blob: unknown, serializer?: Serialiser<TState>): this {
		const ser = serializer ?? this._serializer;
		const next = ser.fromJSON(blob);
		this._state = next;
		return this;
	}

	// ---- Tiny convenience factory ----
	static of<TState, TIn = unknown, TOut = unknown>(
		kind: string,
		initial: TState,
		runner?: (input: TIn, state: Readonly<TState>) => Promise<TOut> | TOut,
		serializer?: Serialiser<TState>
	): Structa<TState, TIn, TOut> {
		return new Structa(kind, initial, runner, serializer);
	}
}
