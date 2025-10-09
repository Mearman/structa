import type {
	CounterState,
	TodoState,
	UserProfileState,
	FormState,
	WorkflowState,
	StateByKind,
	StructaState,
	StateTransition,
	TransitionRegistry,
	StructaStatusState,
	Immutable,
} from "./types";

/**
 * Flexible state transition system for discriminated unions.
 * Users can define their own transitions while maintaining type safety.
 */

/**
 * Create a type-safe transition registry
 */
export function createTransitionRegistry(): TransitionRegistry {
	return {};
}

/**
 * Register a transition for a specific state kind
 */
export function registerTransition<K extends StructaState["kind"]>(
	registry: TransitionRegistry,
	kind: K,
	name: string,
	transition: StateTransition<StateByKind<K>>
): void {
	if (!registry[kind]) {
		registry[kind] = {};
	}
	(registry[kind] as Record<string, StateTransition<StateByKind<K>>>)[name] = transition;
}

/**
 * Apply a registered transition to a state
 */
export function applyTransition<K extends StructaState["kind"]>(
	registry: TransitionRegistry,
	state: StateByKind<K>,
	transitionName: string
): StateByKind<K> {
	const kindRegistry = registry[state.kind];
	if (!kindRegistry || !kindRegistry[transitionName]) {
		throw new Error(`Transition '${transitionName}' not found for state kind '${state.kind}'`);
	}

	const transition = kindRegistry[transitionName] as StateTransition<StateByKind<K>>;
	return transition(state);
}

/**
 * Type-safe transition helper that preserves state kind
 */
export function createTransition<T extends StructaState>(
	transitionFn: (state: T) => T
): StateTransition<T> {
	return transitionFn;
}

/**
 * Common transition helpers for typical state operations
 */

/**
 * Create a transition that updates a specific property
 */
export function updateProperty<T extends StructaState, K extends keyof T>(
	property: K,
	value: T[K]
): StateTransition<T> {
	return (state: T) => ({ ...state, [property]: value });
}

/**
 * Create a transition that merges partial updates
 */
export function mergeUpdates<T extends StructaState>(
	updates: Partial<T>
): StateTransition<T> {
	return (state: T) => ({ ...state, ...updates });
}

/**
 * Create a transition that updates nested properties immutably
 */
export function updateNested<T extends StructaState, K extends keyof T>(
	property: K,
	updater: (current: T[K]) => T[K]
): StateTransition<T> {
	return (state: T) => ({
		...state,
		[property]: updater(state[property]),
	});
}

/**
 * Pre-built transitions for common state types (examples)
 */

/**
 * Counter transitions
 */
export const counterTransitions = {
	increment: createTransition<CounterState>(state => ({
		...state,
		count: state.count + 1,
	})),

	decrement: createTransition<CounterState>(state => ({
		...state,
		count: Math.max(0, state.count - 1),
	})),

	reset: createTransition<CounterState>(state => ({
		...state,
		count: 0,
	})),

	set: (value: number) => createTransition<CounterState>(state => ({
		...state,
		count: Math.max(0, value),
	})),
};

/**
 * Todo transitions
 */
export const todoTransitions = {
	addTask: (title: string) => createTransition<TodoState>(state => ({
		...state,
		tasks: [
			...state.tasks,
			{
				id: crypto.randomUUID(),
				title: title.trim(),
				completed: false,
				createdAt: new Date(),
			},
		],
	})),

	toggleTask: (id: string) => createTransition<TodoState>(state => ({
		...state,
		tasks: state.tasks.map(task =>
			task.id === id ? { ...task, completed: !task.completed } : task
		),
	})),

	deleteTask: (id: string) => createTransition<TodoState>(state => ({
		...state,
		tasks: state.tasks.filter(task => task.id !== id),
	})),

	setFilter: (filter: TodoState["filter"]) => createTransition<TodoState>(state => ({
		...state,
		filter,
	})),

	clearCompleted: createTransition<TodoState>(state => ({
		...state,
		tasks: state.tasks.filter(task => !task.completed),
	})),
};

/**
 * Form transitions
 */
export const formTransitions = {
	setValue: (field: string, value: unknown) => createTransition<FormState>(state => {
		const newValues = { ...state.values, [field]: value };
		const newErrors = { ...state.errors };
		delete newErrors[field]; // Clear errors when value changes

		return {
			...state,
			values: newValues,
			errors: newErrors,
			isValid: Object.keys(newErrors).length === 0,
		};
	}),

	setTouched: (field: string, touched = true) => createTransition<FormState>(state => ({
		...state,
		touched: { ...state.touched, [field]: touched },
	})),

	setErrors: (errors: Record<string, string[]>) => createTransition<FormState>(state => ({
		...state,
		errors,
		isValid: Object.keys(errors).length === 0,
	})),

	setSubmitting: (submitting: boolean) => createTransition<FormState>(state => ({
		...state,
		isSubmitting: submitting,
	})),

	reset: createTransition<FormState>(state => ({
		...state,
		values: {},
		errors: {},
		touched: {},
		isSubmitting: false,
		isValid: true,
	})),
};

/**
 * Workflow transitions
 */
export const workflowTransitions = {
	nextStep: createTransition<WorkflowState>(state => {
		if (state.currentStep >= state.steps.length - 1) {
			return { ...state, isComplete: true };
		}

		const newSteps = state.steps.map((step, index) => {
			if (index === state.currentStep) {
				return { ...step, status: "completed" as const };
			}
			if (index === state.currentStep + 1) {
				return { ...step, status: "active" as const };
			}
			return step;
		});

		return {
			...state,
			steps: newSteps,
			currentStep: state.currentStep + 1,
		};
	}),

	previousStep: createTransition<WorkflowState>(state => {
		if (state.currentStep <= 0) return state;

		const newSteps = state.steps.map((step, index) => {
			if (index === state.currentStep) {
				return { ...step, status: "pending" as const };
			}
			if (index === state.currentStep - 1) {
				return { ...step, status: "active" as const };
			}
			return step;
		});

		return {
			...state,
			steps: newSteps,
			currentStep: state.currentStep - 1,
			isComplete: false,
		};
	}),

	goToStep: (stepIndex: number) => createTransition<WorkflowState>(state => {
		if (stepIndex < 0 || stepIndex >= state.steps.length) return state;

		const newSteps = state.steps.map((step, index) => ({
			...step,
			status: index < stepIndex
				? "completed" as const
				: index === stepIndex
					? "active" as const
					: "pending" as const,
		}));

		return {
			...state,
			steps: newSteps,
			currentStep: stepIndex,
			isComplete: false,
		};
	}),

	updateStepData: (stepId: string, data: unknown) => createTransition<WorkflowState>(state => ({
		...state,
		steps: state.steps.map(step =>
			step.id === stepId ? { ...step, data } : step
		),
	})),

	complete: createTransition<WorkflowState>(state => ({
		...state,
		isComplete: true,
		steps: state.steps.map(step => ({ ...step, status: "completed" as const })),
	})),
};

/**
 * Type-safe state transition helper that works with discriminated unions
 */
export function transitionState<T extends StructaState>(
	state: T,
	transitionFn: (state: T) => T
): T {
	return transitionFn(state);
}

/**
 * Type guard to narrow state type by kind
 */
export function isStateKind<K extends StructaState["kind"]>(
	state: StructaState,
	kind: K
): state is StateByKind<K> {
	return state.kind === kind;
}

/**
 * Status-based discriminated union transitions for Structa instances.
 * These provide type-safe transitions between mutability states.
 */

/**
 * Type-safe transition to immutable status.
 * Only works on mutable states.
 */
export function transitionToImmutable<TData>(
	state: StructaStatusState<TData>
): StructaStatusState<TData> {
	if (state.status === 'mutable') {
		// Note: In a real implementation, this would use the deepImmutable function
		// For now, we'll assume the data is already properly immutable
		return { status: 'immutable', data: state.data as Immutable<TData> };
	}
	return state; // TypeScript knows this is safe - only mutable states can transition
}

/**
 * Type-safe transition to mutable status.
 * Only works on immutable states.
 */
export function transitionToMutable<TData>(
	state: StructaStatusState<TData>
): StructaStatusState<TData> {
	if (state.status === 'immutable') {
		// Create a mutable copy of the immutable data
		return { status: 'mutable', data: structuredClone(state.data) as TData };
	}
	return state; // TypeScript knows this is safe - only immutable states can transition
}

/**
 * Type-safe transition to building status.
 * Can transition from mutable or building states.
 */
export function transitionToBuilding<TData>(
	state: StructaStatusState<TData>
): StructaStatusState<TData> {
	if (state.status === 'mutable') {
		return { status: 'building', data: state.data, changes: {} };
	}
	if (state.status === 'building') {
		return state; // Already building
	}
	// Cannot transition from immutable to building directly
	return state;
}

/**
 * Apply building changes and transition back to mutable.
 * Only works on building states.
 */
export function finalizeBuilding<TData>(
	state: StructaStatusState<TData>
): StructaStatusState<TData> {
	if (state.status === 'building') {
		const newData = { ...state.data, ...state.changes };
		return { status: 'mutable', data: newData };
	}
	return state; // TypeScript knows this is safe - only building states can finalize
}

/**
 * Discard building changes and transition back to mutable.
 * Only works on building states.
 */
export function cancelBuilding<TData>(
	state: StructaStatusState<TData>
): StructaStatusState<TData> {
	if (state.status === 'building') {
		return { status: 'mutable', data: state.data };
	}
	return state; // TypeScript knows this is safe - only building states can cancel
}

/**
 * Stage a change in building mode.
 * Only works on building states.
 */
export function stageChange<TData, K extends keyof TData>(
	state: StructaStatusState<TData>,
	key: K,
	value: TData[K]
): StructaStatusState<TData> {
	if (state.status === 'building') {
		return {
			...state,
			changes: { ...state.changes, [key]: value }
		};
	}
	return state; // TypeScript knows this is safe - only building states can stage changes
}

/**
 * Get the effective data including staged changes.
 * Works on all status types.
 */
export function getEffectiveData<TData>(state: StructaStatusState<TData>): TData {
	if (state.status === 'building') {
		return { ...state.data, ...state.changes };
	}
	return state.data;
}

/**
 * Check if the status allows mutations
 */
export function canMutate<TData>(state: StructaStatusState<TData>): boolean {
	return state.status === 'mutable' || state.status === 'building';
}

/**
 * Check if the status is read-only
 */
export function isReadOnly<TData>(state: StructaStatusState<TData>): boolean {
	return state.status === 'immutable';
}