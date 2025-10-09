import assert from "node:assert";
import { describe, it } from "node:test";
import {
	TypedStructa,
	CounterState,
	TodoState,
	UserProfileState,
	FormState,
	WorkflowState,
	counterTransitions,
	todoTransitions,
	formTransitions,
	workflowTransitions,
	createTransitionRegistry,
	registerTransition,
	applyTransition,
	createTransition,
	isStateKind,
	transitionState,
} from "../../../src/index";

describe("Discriminated Union State Transitions", () => {
	describe("Counter State", () => {
		it("should create a typed counter structa", () => {
			const initialState: CounterState = {
				kind: "counter",
				count: 0,
			};

			const counter = new TypedStructa("counter", initialState);
			assert.strictEqual(counter.getTypedState().count, 0);
			assert.strictEqual(counter.getTypedState().kind, "counter");
		});

		it("should perform type-safe counter transitions", () => {
			const initialState: CounterState = {
				kind: "counter",
				count: 5,
			};

			const counter = new TypedStructa("counter", initialState);

			// Test increment
			const incremented = counter.transition(counterTransitions.increment);
			assert.strictEqual(incremented.getTypedState().count, 6);

			// Test decrement
			const decremented = incremented.transition(counterTransitions.decrement);
			assert.strictEqual(decremented.getTypedState().count, 5);

			// Test set
			const set = counter.transition(counterTransitions.set(10));
			assert.strictEqual(set.getTypedState().count, 10);

			// Test reset
			const reset = set.transition(counterTransitions.reset);
			assert.strictEqual(reset.getTypedState().count, 0);
		});

		it("should use transition registry for custom transitions", () => {
			const registry = createTransitionRegistry();

			// Register custom transitions
			registerTransition(registry, "counter", "double", createTransition<CounterState>(
				state => ({ ...state, count: state.count * 2 })
			));

			const initialState: CounterState = {
				kind: "counter",
				count: 5,
			};

			const counter = new TypedStructa("counter", initialState);
			const doubled = counter.applyTransition(registry, "double");
			assert.strictEqual(doubled.getTypedState().count, 10);
		});
	});

	describe("Todo State", () => {
		it("should manage todo items with type safety", () => {
			const initialState: TodoState = {
				kind: "todo",
				tasks: [],
				filter: "all",
			};

			const todo = new TypedStructa("todo", initialState);

			// Add tasks
			const withTask = todo.transition(todoTransitions.addTask("Buy milk"));
			assert.strictEqual(withTask.getTypedState().tasks.length, 1);
			assert.strictEqual(withTask.getTypedState().tasks[0].title, "Buy milk");
			assert.strictEqual(withTask.getTypedState().tasks[0].completed, false);

			// Toggle task
			const taskId = withTask.getTypedState().tasks[0].id;
			const toggled = withTask.transition(todoTransitions.toggleTask(taskId));
			assert.strictEqual(toggled.getTypedState().tasks[0].completed, true);

			// Change filter
			const filtered = toggled.transition(todoTransitions.setFilter("completed"));
			assert.strictEqual(filtered.getTypedState().filter, "completed");
		});

		it("should use transition registry for todo operations", () => {
			const registry = createTransitionRegistry();

			// Register custom transitions
			registerTransition(registry, "todo", "markAllComplete", createTransition<TodoState>(
				state => ({
					...state,
					tasks: state.tasks.map(task => ({ ...task, completed: true }))
				})
			));

			const initialState: TodoState = {
				kind: "todo",
				tasks: [
					{ id: "1", title: "Task 1", completed: false, createdAt: new Date() },
					{ id: "2", title: "Task 2", completed: false, createdAt: new Date() },
				],
				filter: "all",
			};

			const todo = new TypedStructa("todo", initialState);
			const allComplete = todo.applyTransition(registry, "markAllComplete");

			assert.strictEqual(allComplete.getTypedState().tasks.length, 2);
			assert(allComplete.getTypedState().tasks.every(task => task.completed));
		});
	});

	describe("Form State", () => {
		it("should manage form state with validation", () => {
			const initialState: FormState = {
				kind: "form",
				values: {},
				errors: {},
				touched: {},
				isSubmitting: false,
				isValid: true,
			};

			const form = new TypedStructa("form", initialState);

			// Set values
			const withValues = form.transition(formTransitions.setValue("email", "test@example.com"));
			assert.strictEqual(withValues.getTypedState().values.email, "test@example.com");

			// Set touched
			const touched = withValues.transition(formTransitions.setTouched("email"));
			assert.strictEqual(touched.getTypedState().touched.email, true);

			// Set errors
			const withErrors = touched.transition(formTransitions.setErrors({ email: ["Invalid email"] }));
			assert.deepStrictEqual(withErrors.getTypedState().errors.email, ["Invalid email"]);
			assert.strictEqual(withErrors.getTypedState().isValid, false);
		});
	});

	describe("Workflow State", () => {
		it("should manage multi-step workflows", () => {
			const initialState: WorkflowState = {
				kind: "workflow",
				steps: [
					{ id: "step1", name: "Step 1", status: "active" },
					{ id: "step2", name: "Step 2", status: "pending" },
					{ id: "step3", name: "Step 3", status: "pending" },
				],
				currentStep: 0,
				isComplete: false,
			};

			const workflow = new TypedStructa("workflow", initialState);

			// Move to next step
			const nextStep = workflow.transition(workflowTransitions.nextStep);
			assert.strictEqual(nextStep.getTypedState().currentStep, 1);
			assert.strictEqual(nextStep.getTypedState().steps[0].status, "completed");
			assert.strictEqual(nextStep.getTypedState().steps[1].status, "active");

			// Go to specific step
			const goToStep = nextStep.transition(workflowTransitions.goToStep(2));
			assert.strictEqual(goToStep.getTypedState().currentStep, 2);
			assert.strictEqual(goToStep.getTypedState().steps[2].status, "active");

			// Complete workflow
			const completed = goToStep.transition(workflowTransitions.complete);
			assert.strictEqual(completed.getTypedState().isComplete, true);
			assert.strictEqual(completed.getTypedState().steps[2].status, "completed");
		});
	});

	describe("Type Guards and Utilities", () => {
		it("should correctly identify state kinds", () => {
			const counterState: CounterState = { kind: "counter", count: 0 };
			const todoState: TodoState = { kind: "todo", tasks: [], filter: "all" };

			assert(isStateKind(counterState, "counter"));
			assert(!isStateKind(counterState, "todo"));
			assert(isStateKind(todoState, "todo"));
			assert(!isStateKind(todoState, "counter"));
		});

		it("should support type-safe transitions with transitionState", () => {
			const counterState: CounterState = { kind: "counter", count: 5 };

			const incremented = transitionState(counterState, state => ({
				...state,
				count: state.count + 1,
			}));

			assert.strictEqual(incremented.count, 6);
			assert.strictEqual(incremented.kind, "counter");
		});

		it("should check state kind with isKind method", () => {
			const counter = new TypedStructa("counter", { kind: "counter", count: 0 });
			const todo = new TypedStructa("todo", { kind: "todo", tasks: [], filter: "all" });

			assert(counter.isKind("counter"));
			assert(!counter.isKind("todo"));
			assert(todo.isKind("todo"));
			assert(!todo.isKind("counter"));
		});
	});
});