// src/structu.ts
import type { Immutable, Runnable, Serialiser } from "./types";

/**
 * AbstractStructu — domain-agnostic base with all patterns as methods.
 * Subclasses inherit fluent, builder, factory, declarative, and pipeline.
 */
export abstract class AbstractStructu<TState, TIn = unknown, TOut = unknown> {
	public readonly kind: string;
	protected _state: TState;
	protected _runner?: (input: TIn) => Promise<TOut> | TOut;

	constructor(kind: string, initial: TState) {
		this.kind = kind;
		this._state = initial;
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
		return Object.freeze(snap) as Immutable<TState>;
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
			done(): AbstractStructu<TState, TIn, TOut> {
				return self;
			},
		};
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
				return Object.freeze(staged) as Immutable<TState>;
			},
		};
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
					self._runner
				);
			},
			fork(patch?: Partial<TState>): Structa<TState, TIn, TOut> {
				return this.clone(patch);
			},
		};
	}

	// ---------- Declarative Pattern ----------
	declarative(serializer: Serialiser<TState>) {
		const self = this;
		return {
			toJSON(): unknown {
				return serializer.toJSON(self.state);
			},
			fromJSON(blob: unknown): Structa<TState, TIn, TOut> {
				const next = serializer.fromJSON(blob);
				return new Structa<TState, TIn, TOut>(
					self.kind,
					next,
					self._runner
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
		next: AbstractStructu<unknown, TOut, UOut> & Runnable<TOut, UOut>
	): Structa<{}, TIn, UOut> & Runnable<TIn, UOut> {
		const self = this as AbstractStructu<TState, TIn, TOut> &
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
	extends AbstractStructu<TState, TIn, TOut>
	implements Runnable<TIn, TOut>
{
	constructor(
		kind: string,
		initial: TState,
		runner?: (input: TIn, state: Readonly<TState>) => Promise<TOut> | TOut
	) {
		super(kind, initial);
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
		serializer: Serialiser<TState>
	): Structa<TState, TIn, TOut> {
		const state = serializer.fromJSON(blob);
		return new Structa<TState, TIn, TOut>(kind, state);
	}

	rehydrate(blob: unknown, serializer: Serialiser<TState>): this {
		const next = serializer.fromJSON(blob);
		this._state = next;
		return this;
	}

	// ---- Tiny convenience factory ----
	static of<TState, TIn = unknown, TOut = unknown>(
		kind: string,
		initial: TState,
		runner?: (input: TIn, state: Readonly<TState>) => Promise<TOut> | TOut
	): Structa<TState, TIn, TOut> {
		return new Structa(kind, initial, runner);
	}
}
