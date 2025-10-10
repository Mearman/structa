// src/types.ts

export type Brand<T, B extends string> = T & { readonly __brand: B };
export type Immutable<T> = Brand<Readonly<T>, "Immutable">;

// Simple, pluggable serialiser (caller controls the format, e.g. JSON)
export interface Serialiser<T> {
	toJSON(state: Readonly<T>): unknown;
	fromJSON(blob: unknown): T;
}

/**
 * Base discriminated union for Structa states.
 * All states must have a 'kind' property that acts as the discriminant.
 */
export interface BaseStructaState {
	readonly kind: string;
}

/**
 * Counter state - for simple counting operations
 */
export interface CounterState extends BaseStructaState {
	readonly kind: "counter";
	count: number;
}

/**
 * Todo state - for task management
 */
export interface TodoState extends BaseStructaState {
	readonly kind: "todo";
	tasks: Array<{
		id: string;
		title: string;
		completed: boolean;
		createdAt: Date;
	}>;
	filter: "all" | "active" | "completed";
}

/**
 * User profile state - for user management
 */
export interface UserProfileState extends BaseStructaState {
	readonly kind: "user-profile";
	user: {
		id: string;
		name: string;
		email: string;
		avatar?: string;
	};
	preferences: Record<string, unknown>;
	lastLogin: Date;
}

/**
 * Form state - for form management with validation
 */
export interface FormState extends BaseStructaState {
	readonly kind: "form";
	values: Record<string, unknown>;
	errors: Record<string, string[]>;
	touched: Record<string, boolean>;
	isSubmitting: boolean;
	isValid: boolean;
}

/**
 * Workflow state - for multi-step processes
 */
export interface WorkflowState extends BaseStructaState {
	readonly kind: "workflow";
	steps: Array<{
		id: string;
		name: string;
		status: "pending" | "active" | "completed" | "error";
		data?: unknown;
	}>;
	currentStep: number;
	isComplete: boolean;
}

/**
 * Union type of all supported Structa states
 */
export type StructaState =
	| CounterState
	| TodoState
	| UserProfileState
	| FormState
	| WorkflowState;

/**
 * Type guard to check if a value is a valid StructaState
 */
export function isStructaState(value: unknown): value is StructaState {
	return (
		typeof value === "object" &&
		value !== null &&
		typeof (value as Record<string, unknown>).kind === "string" &&
		isValidStateKind((value as Record<string, unknown>).kind as string)
	);
}

/**
 * Helper function to validate state kinds
 */
function isValidStateKind(kind: string): kind is StructaState["kind"] {
	const validKinds: StructaState["kind"][] = ["counter", "todo", "user-profile", "form", "workflow"];
	return validKinds.includes(kind as StructaState["kind"]);
}

/**
 * Extract state type by kind
 */
export type StateByKind<K extends StructaState["kind"]> = Extract<StructaState, { kind: K }>;

/**
 * Generic state transition function type
 * Users can define their own transitions that maintain the state's kind
 */
export type StateTransition<T extends StructaState> = (state: T) => T;

/**
 * Type-safe transition registry for organizing transitions by state kind
 */
export type TransitionRegistry = {
	[K in StructaState["kind"]]?: Record<string, StateTransition<StateByKind<K>>>;
};

/**
 * Discriminated union for Structa instance states based on mutability status.
 * Provides type-safe state transitions and prevents impossible states.
 */
export type StructaStatusState<TData> =
	| { status: 'mutable'; data: TData }
	| { status: 'immutable'; data: Immutable<TData> }
	| { status: 'building'; data: TData; changes: Partial<TData> };

/**
 * Type guard to check if a value is a valid StructaStatusState
 */
export function isStructaStatusState<TData>(value: unknown): value is StructaStatusState<TData> {
	return (
		typeof value === "object" &&
		value !== null &&
		typeof (value as Record<string, unknown>).status === "string" &&
		isValidStatus((value as Record<string, unknown>).status as string)
	);
}

/**
 * Helper function to validate status values
 */
function isValidStatus(status: string): status is StructaStatusState<unknown>["status"] {
	const validStatuses: StructaStatusState<unknown>["status"][] = ["mutable", "immutable", "building"];
	return validStatuses.includes(status as StructaStatusState<unknown>["status"]);
}

/**
 * Type guard for mutable status
 */
export function isMutableStatus<TData>(state: StructaStatusState<TData>): state is { status: 'mutable'; data: TData } {
	return state.status === 'mutable';
}

/**
 * Type guard for immutable status
 */
export function isImmutableStatus<TData>(state: StructaStatusState<TData>): state is { status: 'immutable'; data: Immutable<TData> } {
	return state.status === 'immutable';
}

/**
 * Type guard for building status
 */
export function isBuildingStatus<TData>(state: StructaStatusState<TData>): state is { status: 'building'; data: TData; changes: Partial<TData> } {
	return state.status === 'building';
}
