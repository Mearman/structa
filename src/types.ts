// src/types.ts

export type Brand<T, B extends string> = T & { readonly __brand: B };
export type Immutable<T> = Brand<Readonly<T>, "Immutable">;

// Simple, pluggable serialiser (caller controls the format, e.g. JSON)
export interface Serialiser<T> {
	toJSON(state: Readonly<T>): unknown;
	fromJSON(blob: unknown): T;
}

// Runnable constraint for the pipeline/compositional pattern
export interface Runnable<I, O> {
	run(input: I): Promise<O> | O;
}
