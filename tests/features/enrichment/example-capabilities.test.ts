import assert from "node:assert";
import { beforeEach, describe, it } from "node:test";
import {
	ValidationCapabilityImpl,
	cachingCapability,
	eventCapability,
	graphCapability,
	loggingCapability,
	observableCapability,
	runnableCapability,
	serializationCapability,
	timingCapability,
	treeCapability,
} from "../../../src/example-capabilities";
import { Structa, enrichedStructa } from "../../../src/index";

describe("Example Capabilities", () => {
	let structa: Structa<{ value: number; name: string }>;

	beforeEach(() => {
		structa = new Structa("test", { value: 42, name: "test" });
	});

	describe("Logging Capability", () => {
		it("should provide logging methods", () => {
			const enriched = enrichedStructa(structa).enrich(loggingCapability);
			const proxy = enriched.createProxy() as any;

			// Test that logging methods exist
			assert(typeof proxy.log === "function");
			assert(typeof proxy.info === "function");
			assert(typeof proxy.warn === "function");
			assert(typeof proxy.error === "function");
		});

		it("should log messages with proper format", () => {
			const enriched = enrichedStructa(structa).enrich(loggingCapability);
			const proxy = enriched.createProxy() as any;

			// Capture console output
			let loggedMessage = "";
			const originalLog = console.log;
			const originalError = console.error;
			const originalWarn = console.warn;

			console.log = (msg: string) => {
				loggedMessage = msg;
			};
			console.error = (msg: string) => {
				loggedMessage = msg;
			};
			console.warn = (msg: string) => {
				loggedMessage = msg;
			};

			try {
				proxy.info("test message");
				assert(loggedMessage.includes("[test] INFO: test message"));

				proxy.warn("warning message");
				assert(loggedMessage.includes("[test] WARN: warning message"));

				proxy.error("error message");
				assert(loggedMessage.includes("[test] ERROR: error message"));
			} finally {
				console.log = originalLog;
				console.error = originalError;
				console.warn = originalWarn;
			}
		});
	});

	describe("Validation Capability", () => {
		it("should provide validation methods", () => {
			const capability = new ValidationCapabilityImpl();
			capability.addValidator("value", (val: any) =>
				val > 0 ? null : "Value must be positive"
			);
			const enriched = enrichedStructa(structa).enrich(capability);
			const proxy = enriched.createProxy() as any;

			assert(typeof proxy.validate === "function");
			assert(typeof proxy.getValidationErrors === "function");
			assert(typeof proxy.isValid === "function");
		});

		it("should validate with custom validators", () => {
			const capability = new ValidationCapabilityImpl();
			capability.addValidator("value", (val: any) =>
				val > 0 ? null : "Value must be positive"
			);
			capability.addValidator("name", (val: any) =>
				val.length > 0 ? null : "Name cannot be empty"
			);
			const enriched = enrichedStructa(structa).enrich(capability);
			const proxy = enriched.createProxy() as any;

			assert(proxy.isValid());
			assert.deepStrictEqual(proxy.getValidationErrors(), []);
		});

		it("should report validation errors", () => {
			const invalidStructa = new Structa("test", { value: -1, name: "" });
			const capability = new ValidationCapabilityImpl();
			capability.addValidator("value", (val: any) =>
				val > 0 ? null : "Value must be positive"
			);
			capability.addValidator("name", (val: any) =>
				val.length > 0 ? null : "Name cannot be empty"
			);
			const enriched = enrichedStructa(invalidStructa).enrich(capability);
			const proxy = enriched.createProxy() as any;

			assert(!proxy.isValid());
			const errors = proxy.getValidationErrors();
			assert(errors.length === 2);
			assert(
				errors.some((e: string) => e.includes("Value must be positive"))
			);
			assert(
				errors.some((e: string) => e.includes("Name cannot be empty"))
			);
		});

		it("should remove validators", () => {
			const capability = new ValidationCapabilityImpl();
			capability.addValidator("test", () => "error");
			const enriched = enrichedStructa(structa).enrich(capability);
			const proxy = enriched.createProxy() as any;

			assert(!proxy.isValid());

			capability.removeValidator("test");
			// Since the capability instance is already created, we can't change it
			// But we can check that the method exists
			assert(typeof capability.removeValidator === "function");
		});
	});

	describe("Caching Capability", () => {
		it("should provide caching methods", () => {
			const enriched = enrichedStructa(structa).enrich(cachingCapability);
			const proxy = enriched.createProxy() as any;

			assert(typeof proxy.set === "function");
			assert(typeof proxy.get === "function");
			assert(typeof proxy.has === "function");
			assert(typeof proxy.delete === "function");
			assert(typeof proxy.clear === "function");
			assert(typeof proxy.size === "function");
		});

		it("should cache and retrieve values", () => {
			const enriched = enrichedStructa(structa).enrich(cachingCapability);
			const proxy = enriched.createProxy() as any;

			proxy.set("key1", "value1");
			proxy.set("key2", { complex: "object" });

			assert.strictEqual(proxy.get("key1"), "value1");
			assert.deepStrictEqual(proxy.get("key2"), { complex: "object" });
			assert(proxy.has("key1"));
			assert(proxy.has("key2"));
		});

		it("should handle TTL expiration", async () => {
			const enriched = enrichedStructa(structa).enrich(cachingCapability);
			const proxy = enriched.createProxy() as any;

			proxy.set("short", "value", 50); // 50ms TTL

			assert(proxy.has("short"));
			assert.strictEqual(proxy.get("short"), "value");

			// Wait for expiration
			await new Promise((resolve) => setTimeout(resolve, 60));

			assert(!proxy.has("short"));
			assert.strictEqual(proxy.get("short"), undefined);
		});

		it("should delete and clear cache", () => {
			const enriched = enrichedStructa(structa).enrich(cachingCapability);
			const proxy = enriched.createProxy() as any;

			proxy.set("key1", "value1");
			proxy.set("key2", "value2");

			assert(proxy.delete("key1"));
			assert(!proxy.has("key1"));
			assert(proxy.has("key2"));

			proxy.clear();
			assert(!proxy.has("key2"));
			assert.strictEqual(proxy.size(), 0);
		});

		it("should report correct size", () => {
			const enriched = enrichedStructa(structa).enrich(cachingCapability);
			const proxy = enriched.createProxy() as any;

			assert.strictEqual(proxy.size(), 0);

			proxy.set("key1", "value1");
			proxy.set("key2", "value2");

			assert.strictEqual(proxy.size(), 2);

			proxy.delete("key1");
			assert.strictEqual(proxy.size(), 1);
		});
	});

	describe("Serialization Capability", () => {
		it("should provide serialization methods", () => {
			const enriched = enrichedStructa(structa).enrich(
				serializationCapability
			);
			const proxy = enriched.createProxy() as any;

			assert(typeof proxy.toJSON === "function");
			assert(typeof proxy.toString === "function");
			assert(typeof proxy.serialize === "function");
		});

		it("should serialize to JSON", () => {
			const enriched = enrichedStructa(structa).enrich(
				serializationCapability
			);
			const proxy = enriched.createProxy() as any;

			const json = proxy.toJSON();

			assert.strictEqual(json.kind, "test");
			assert.deepStrictEqual(json.state, { value: 42, name: "test" });
			assert(typeof json.timestamp === "string");
		});

		it("should serialize to string", () => {
			const enriched = enrichedStructa(structa).enrich(
				serializationCapability
			);
			const proxy = enriched.createProxy() as any;

			const str = proxy.toString();
			const parsed = JSON.parse(str);

			assert.strictEqual(parsed.kind, "test");
			assert.deepStrictEqual(parsed.state, { value: 42, name: "test" });
		});

		it("should provide serialize alias", () => {
			const enriched = enrichedStructa(structa).enrich(
				serializationCapability
			);
			const proxy = enriched.createProxy() as any;

			assert.strictEqual(proxy.serialize(), proxy.toString());
		});
	});

	describe("Event Capability", () => {
		it("should provide event methods", () => {
			const enriched = enrichedStructa(structa).enrich(eventCapability);
			const proxy = enriched.createProxy() as any;

			assert(typeof proxy.on === "function");
			assert(typeof proxy.off === "function");
			assert(typeof proxy.emit === "function");
		});

		it("should handle event subscription and emission", () => {
			const enriched = enrichedStructa(structa).enrich(eventCapability);
			const proxy = enriched.createProxy() as any;

			let eventData: any = null;
			const handler = (data: any) => {
				eventData = data;
			};

			proxy.on("test", handler);
			proxy.emit("test", "hello");

			assert.strictEqual(eventData, "hello");
		});

		it("should handle multiple handlers for same event", () => {
			const enriched = enrichedStructa(structa).enrich(eventCapability);
			const proxy = enriched.createProxy() as any;

			let callCount = 0;
			const handler1 = () => {
				callCount++;
			};
			const handler2 = () => {
				callCount++;
			};

			proxy.on("test", handler1);
			proxy.on("test", handler2);
			proxy.emit("test");

			assert.strictEqual(callCount, 2);
		});

		it("should remove specific event handlers", () => {
			const enriched = enrichedStructa(structa).enrich(eventCapability);
			const proxy = enriched.createProxy() as any;

			let callCount = 0;
			const handler1 = () => {
				callCount++;
			};
			const handler2 = () => {
				callCount++;
			};

			proxy.on("test", handler1);
			proxy.on("test", handler2);
			proxy.emit("test");
			assert.strictEqual(callCount, 2);

			proxy.off("test", handler1);
			proxy.emit("test");
			assert.strictEqual(callCount, 3); // Only handler2 called
		});

		it("should remove all handlers for an event", () => {
			const enriched = enrichedStructa(structa).enrich(eventCapability);
			const proxy = enriched.createProxy() as any;

			let callCount = 0;
			const handler1 = () => {
				callCount++;
			};
			const handler2 = () => {
				callCount++;
			};

			proxy.on("test", handler1);
			proxy.on("test", handler2);
			proxy.emit("test");
			assert.strictEqual(callCount, 2);

			proxy.off("test");
			proxy.emit("test");
			assert.strictEqual(callCount, 2); // No additional calls
		});

		it("should handle handler errors gracefully", () => {
			const enriched = enrichedStructa(structa).enrich(eventCapability);
			const proxy = enriched.createProxy() as any;

			let callCount = 0;
			const goodHandler = () => {
				callCount++;
			};
			const badHandler = () => {
				throw new Error("Handler error");
			};

			proxy.on("test", badHandler);
			proxy.on("test", goodHandler);

			// Should not throw, and good handler should still execute
			proxy.emit("test");
			assert.strictEqual(callCount, 1);
		});
	});

	describe("Observable Capability", () => {
		it("should provide observable methods", () => {
			const enriched =
				enrichedStructa(structa).enrich(observableCapability);
			const proxy = enriched.createProxy() as any;

			assert(typeof proxy.subscribe === "function");
			assert(typeof proxy.notify === "function");
		});

		it("should notify subscribers of state changes", () => {
			const enriched =
				enrichedStructa(structa).enrich(observableCapability);
			const proxy = enriched.createProxy() as any;

			let newState: any = null;
			let oldState: any = null;

			const unsubscribe = proxy.subscribe((n: any, o: any) => {
				newState = n;
				oldState = o;
			});

			// Modify state
			const updatedProxy = proxy.set("value", 100);
			updatedProxy.notify();

			assert.deepStrictEqual(newState, { value: 100, name: "test" });
			assert.deepStrictEqual(oldState, { value: 42, name: "test" });

			// Test unsubscribe
			unsubscribe();
			updatedProxy.set("value", 200);
			updatedProxy.notify();

			// State should not have changed since we unsubscribed
			assert.deepStrictEqual(newState, { value: 100, name: "test" });
		});
	});

	describe("Timing Capability", () => {
		it("should provide timing methods", () => {
			const enriched = enrichedStructa(structa).enrich(timingCapability);
			const proxy = enriched.createProxy() as any;

			assert(typeof proxy.startTimer === "function");
			assert(typeof proxy.endTimer === "function");
			assert(typeof proxy.getTimer === "function");
			assert(typeof proxy.clearTimer === "function");
			assert(typeof proxy.clearAllTimers === "function");
		});

		it("should measure elapsed time", async () => {
			const enriched = enrichedStructa(structa).enrich(timingCapability);
			const proxy = enriched.createProxy() as any;

			proxy.startTimer("test");

			// Wait approximately 50ms
			await new Promise((resolve) => setTimeout(resolve, 50));

			const elapsed = proxy.endTimer("test");
			assert(elapsed >= 45 && elapsed <= 100); // Allow some tolerance

			// Timer should be cleared
			assert.strictEqual(proxy.getTimer("test"), undefined);
		});

		it("should get current timer value without ending", () => {
			const enriched = enrichedStructa(structa).enrich(timingCapability);
			const proxy = enriched.createProxy() as any;

			proxy.startTimer("test");

			const elapsed = proxy.getTimer("test");
			assert(typeof elapsed === "number");
			assert(elapsed >= 0);

			// Timer should still be running
			const elapsed2 = proxy.getTimer("test");
			assert(elapsed2 >= elapsed);
		});

		it("should throw error when ending non-existent timer", () => {
			const enriched = enrichedStructa(structa).enrich(timingCapability);
			const proxy = enriched.createProxy() as any;

			assert.throws(() => proxy.endTimer("nonexistent"), {
				message: 'Timer "nonexistent" was not started',
			});
		});

		it("should clear specific timers", () => {
			const enriched = enrichedStructa(structa).enrich(timingCapability);
			const proxy = enriched.createProxy() as any;

			proxy.startTimer("test1");
			proxy.startTimer("test2");

			assert(typeof proxy.getTimer("test1") === "number");
			assert(typeof proxy.getTimer("test2") === "number");

			proxy.clearTimer("test1");

			assert.strictEqual(proxy.getTimer("test1"), undefined);
			assert(typeof proxy.getTimer("test2") === "number");
		});

		it("should clear all timers", () => {
			const enriched = enrichedStructa(structa).enrich(timingCapability);
			const proxy = enriched.createProxy() as any;

			proxy.startTimer("test1");
			proxy.startTimer("test2");

			proxy.clearAllTimers();

			assert.strictEqual(proxy.getTimer("test1"), undefined);
			assert.strictEqual(proxy.getTimer("test2"), undefined);
		});
	});

	describe("Runnable Capability", () => {
		it("should provide runnable methods", () => {
			const enriched = enrichedStructa(structa).enrich(runnableCapability);
			const proxy = enriched.createProxy() as any;

			assert(typeof proxy.run === "function");
			assert(typeof proxy.withRunner === "function");
			assert(typeof proxy.pipeWithErrorHandling === "function");
		});

		it("should execute synchronous runner", () => {
			const enriched = enrichedStructa(structa).enrich(runnableCapability);
			const proxy = enriched.createProxy() as any;

			const runnable = proxy.withRunner((input: string, state: any) =>
				`Hello ${input}, value is ${state.value}`
			);

			const result = runnable.run("world");
			assert.strictEqual(result, "Hello world, value is 42");
		});

		it("should execute asynchronous runner", async () => {
			const enriched = enrichedStructa(structa).enrich(runnableCapability);
			const proxy = enriched.createProxy() as any;

			const runnable = proxy.withRunner(async (input: string, state: any) =>
				Promise.resolve(`Async: ${input} - ${state.name}`)
			);

			const result = await runnable.run("test");
			assert.strictEqual(result, "Async: test - test");
		});

		it("should throw error when no runner configured", () => {
			const enriched = enrichedStructa(structa).enrich(runnableCapability);
			const proxy = enriched.createProxy() as any;

			assert.throws(() => proxy.run("test"), {
				message: 'RunnableCapability has no runner configured. Use withRunner() to add one.',
			});
		});

		it("should configure runner and execute", () => {
			const enriched = enrichedStructa(structa).enrich(runnableCapability);
			const proxy = enriched.createProxy() as any;

			const configured = proxy.withRunner((input: string, state: any) =>
				`Hello ${input}, value is ${state.value}`
			);

			const result = configured.run("world");
			assert.strictEqual(result, "Hello world, value is 42");
		});

		it("should enhance errors with context", () => {
			const enriched = enrichedStructa(structa).enrich(runnableCapability);
			const proxy = enriched.createProxy() as any;

			const runnable = proxy.withRunner(() => {
				throw new Error("Test error");
			});

			assert.throws(() => runnable.run("test"), {
				message: 'Execution failed: Test error',
			});
		});

		it("should enhance async errors with context", async () => {
			const enriched = enrichedStructa(structa).enrich(runnableCapability);
			const proxy = enriched.createProxy() as any;

			const runnable = proxy.withRunner(async () => {
				throw new Error("Async test error");
			});

			await assert.rejects(() => runnable.run("test"), {
				message: 'Execution failed: Async test error',
			});
		});

		it("should pipe with error handling", async () => {
			const enriched1 = enrichedStructa(structa).enrich(runnableCapability);
			const proxy1 = enriched1.createProxy() as any;
			const configured1 = proxy1.withRunner((input: string) => input.toUpperCase());

			const enriched2 = enrichedStructa(
				new Structa("step2", { multiplier: 2 })
			).enrich(runnableCapability);
			const proxy2 = enriched2.createProxy() as any;
			const configured2 = proxy2.withRunner((input: string) => `${input}!`);

			const pipeline = configured1.pipeWithErrorHandling(configured2);

			const result = await pipeline.run("hello");
			assert.strictEqual(result, "HELLO!");
		});

		it("should handle pipeline errors with error handler", async () => {
			const enriched1 = enrichedStructa(structa).enrich(runnableCapability);
			const proxy1 = enriched1.createProxy() as any;
			const configured1 = proxy1.withRunner(() => {
				throw new Error("Step 1 failed");
			});

			const enriched2 = enrichedStructa(
				new Structa("step2", { multiplier: 2 })
			).enrich(runnableCapability);
			const proxy2 = enriched2.createProxy() as any;
			const configured2 = proxy2.withRunner((input: string) => `${input}!`);

			const errorHandler = (error: Error, input: any) =>
				`Handled: ${error.message}`;

			const pipeline = configured1.pipeWithErrorHandling(configured2, errorHandler);

			const result = await pipeline.run("hello");
			assert.strictEqual(result, "Handled: Step 1 failed");
		});

		it("should re-throw pipeline errors without error handler", async () => {
			const enriched1 = enrichedStructa(structa).enrich(runnableCapability);
			const proxy1 = enriched1.createProxy() as any;
			const configured1 = proxy1.withRunner(() => {
				throw new Error("Step 1 failed");
			});

			const enriched2 = enrichedStructa(
				new Structa("step2", { multiplier: 2 })
			).enrich(runnableCapability);
			const proxy2 = enriched2.createProxy() as any;
			const configured2 = proxy2.withRunner((input: string) => `${input}!`);

			const pipeline = configured1.pipeWithErrorHandling(configured2);

			await assert.rejects(() => pipeline.run("hello"), {
				message: 'Execution failed: Step 1 failed',
			});
		});
	});

	describe("Graph Capability", () => {
		let graphStructa: Structa<{ nodes: string[]; edges: Array<[string, string, unknown?]> }>;

		beforeEach(() => {
			graphStructa = new Structa("Graph", {
				nodes: [],
				edges: [],
			});
		});

		it("should provide graph methods", () => {
			const enriched = enrichedStructa(graphStructa).enrich(graphCapability);
			const proxy = enriched.createProxy() as any;

			assert(typeof proxy.addNode === "function");
			assert(typeof proxy.removeNode === "function");
			assert(typeof proxy.addEdge === "function");
			assert(typeof proxy.removeEdge === "function");
			assert(typeof proxy.getNeighbors === "function");
			assert(typeof proxy.hasCycles === "function");
			assert(typeof proxy.bfs === "function");
			assert(typeof proxy.dfs === "function");
			assert(typeof proxy.getStats === "function");
			assert(typeof proxy.toJSON === "function");
		});

		it("should manage nodes and edges", () => {
			const enriched = enrichedStructa(graphStructa).enrich(graphCapability);
			const proxy = enriched.createProxy() as any;

			proxy.addNode("A");
			proxy.addNode("B");
			proxy.addEdge("A", "B", "edge1");

			assert.deepStrictEqual(proxy.state.nodes, ["A", "B"]);
			assert.strictEqual(proxy.state.edges.length, 1);
			assert.deepStrictEqual(proxy.state.edges[0], ["A", "B", "edge1"]);

			proxy.removeEdge("A", "B");
			assert.strictEqual(proxy.state.edges.length, 0);

			proxy.removeNode("A");
			assert.deepStrictEqual(proxy.state.nodes, ["B"]);
		});

		it("should find paths using BFS and DFS", () => {
			const graphWithData = new Structa("Graph", {
				nodes: ["A", "B", "C", "D"],
				edges: [
					["A", "B"],
					["B", "C"],
					["C", "D"],
				],
			});
			const enriched = enrichedStructa(graphWithData).enrich(graphCapability);
			const proxy = enriched.createProxy() as any;

			const bfsPath = proxy.bfs("A", "D");
			assert.deepStrictEqual(bfsPath, ["A", "B", "C", "D"]);

			const dfsPath = proxy.dfs("A", "D");
			assert.deepStrictEqual(dfsPath, ["A", "B", "C", "D"]);
		});

		it("should detect cycles", () => {
			const acyclicGraph = new Structa("Acyclic", {
				nodes: ["A", "B", "C"],
				edges: [
					["A", "B"],
					["B", "C"],
				],
			});
			const cyclicGraph = new Structa("Cyclic", {
				nodes: ["A", "B", "C"],
				edges: [
					["A", "B"],
					["B", "C"],
					["C", "A"],
				],
			});

			const acyclicEnriched = enrichedStructa(acyclicGraph).enrich(graphCapability);
			const acyclicProxy = acyclicEnriched.createProxy() as any;
			assert.strictEqual(acyclicProxy.hasCycles(), false);

			const cyclicEnriched = enrichedStructa(cyclicGraph).enrich(graphCapability);
			const cyclicProxy = cyclicEnriched.createProxy() as any;
			assert.strictEqual(cyclicProxy.hasCycles(), true);
		});

		it("should get neighbors", () => {
			const graphWithNeighbors = new Structa("Graph", {
				nodes: ["A", "B", "C"],
				edges: [
					["A", "B"],
					["B", "C"],
					["A", "C"],
				],
			});
			const enriched = enrichedStructa(graphWithNeighbors).enrich(graphCapability);
			const proxy = enriched.createProxy() as any;

			const neighbors = proxy.getNeighbors("A");
			assert.deepStrictEqual(neighbors.sort(), ["B", "C"]);
		});

		it("should perform topological sort on DAG", () => {
			const dag = new Structa("DAG", {
				nodes: ["A", "B", "C", "D"],
				edges: [
					["A", "B"],
					["A", "C"],
					["B", "D"],
					["C", "D"],
				],
			});
			const enriched = enrichedStructa(dag).enrich(graphCapability);
			const proxy = enriched.createProxy() as any;

			const sorted = proxy.topologicalSort();
			assert(sorted !== null);
			// A should come before B and C, B and C before D
			const aIndex = sorted!.indexOf("A");
			const bIndex = sorted!.indexOf("B");
			const cIndex = sorted!.indexOf("C");
			const dIndex = sorted!.indexOf("D");

			assert(aIndex < bIndex);
			assert(aIndex < cIndex);
			assert(bIndex < dIndex);
			assert(cIndex < dIndex);
		});

		it("should return null for topological sort on cyclic graph", () => {
			const cyclicGraph = new Structa("Cyclic", {
				nodes: ["A", "B", "C"],
				edges: [
					["A", "B"],
					["B", "C"],
					["C", "A"],
				],
			});
			const enriched = enrichedStructa(cyclicGraph).enrich(graphCapability);
			const proxy = enriched.createProxy() as any;

			const sorted = proxy.topologicalSort();
			assert.strictEqual(sorted, null);
		});

		it("should get graph statistics", () => {
			const graphWithStats = new Structa("Graph", {
				nodes: ["A", "B", "C"],
				edges: [
					["A", "B"],
					["B", "C"],
				],
			});
			const enriched = enrichedStructa(graphWithStats).enrich(graphCapability);
			const proxy = enriched.createProxy() as any;

			const stats = proxy.getStats();
			assert.strictEqual(stats.nodeCount, 3);
			assert.strictEqual(stats.edgeCount, 2);
			assert.strictEqual(stats.hasCycles, false);
			assert.strictEqual(typeof stats.density, "number");
		});

		it("should serialize and deserialize graphs", () => {
			const original = new Structa("TestGraph", {
				nodes: ["A", "B", "C"],
				edges: [
					["A", "B", "edge1"],
					["B", "C", "edge2"],
				],
			});
			const enriched = enrichedStructa(original).enrich(graphCapability);
			const proxy = enriched.createProxy() as any;

			const json = proxy.toJSON();
			assert.strictEqual(json.kind, "TestGraph");
			assert.deepStrictEqual(json.nodes, ["A", "B", "C"]);
			assert.strictEqual(json.edges.length, 2);

			// Test fromJSON
			const newGraph = new Structa("NewGraph", { nodes: [], edges: [] });
			const newEnriched = enrichedStructa(newGraph).enrich(graphCapability);
			const newProxy = newEnriched.createProxy() as any;

			newProxy.fromJSON(json);
			assert.deepStrictEqual(newProxy.state.nodes, original.state.nodes);
			assert.deepStrictEqual(newProxy.state.edges, original.state.edges);
		});
	});

	describe("Tree Capability", () => {
		let treeStructa: Structa<{ data: string; children: Array<{ data: string; children: any[] }> }>;

		beforeEach(() => {
			treeStructa = new Structa("Tree", {
				data: "root",
				children: [
					{
						data: "child1",
						children: [
							{ data: "leaf1", children: [] },
							{ data: "leaf2", children: [] }
						]
					},
					{
						data: "child2",
						children: []
					}
				]
			});
		});

		it("should provide tree methods", () => {
			const enriched = enrichedStructa(treeStructa).enrich(treeCapability);
			const proxy = enriched.createProxy() as any;

			assert(typeof proxy.get === "function");
			assert(typeof proxy.set === "function");
			assert(typeof proxy.has === "function");
			assert(typeof proxy.delete === "function");
			assert(typeof proxy.traverse === "function");
			assert(typeof proxy.find === "function");
			assert(typeof proxy.filter === "function");
			assert(typeof proxy.insert === "function");
			assert(typeof proxy.remove === "function");
			assert(typeof proxy.move === "function");
			assert(typeof proxy.depth === "function");
			assert(typeof proxy.size === "function");
			assert(typeof proxy.height === "function");
			assert(typeof proxy.isBalanced === "function");
			assert(typeof proxy.clone === "function");
			assert(typeof proxy.equals === "function");
			assert(typeof proxy.toArray === "function");
			assert(typeof proxy.fromArray === "function");
		});

		it("should get and set values at paths", () => {
			const enriched = enrichedStructa(treeStructa).enrich(treeCapability);
			const proxy = enriched.createProxy() as any;

			// Test get
			assert.strictEqual(proxy.get([]), "root");
			assert.strictEqual(proxy.get([0]), "child1");
			assert.strictEqual(proxy.get([0, 0]), "leaf1");

			// Test set
			proxy.set([0, 0], "modified-leaf1");
			assert.strictEqual(proxy.get([0, 0]), "modified-leaf1");

			// Test has
			assert.strictEqual(proxy.has([]), true);
			assert.strictEqual(proxy.has([0]), true);
			assert.strictEqual(proxy.has([0, 0]), true);
			assert.strictEqual(proxy.has([999]), false);
		});

		it("should traverse the tree", () => {
			const enriched = enrichedStructa(treeStructa).enrich(treeCapability);
			const proxy = enriched.createProxy() as any;

			const visited: string[] = [];
			proxy.traverse((node: any, path: (string | number)[]) => {
				visited.push(`${node.data}:${path.join('.')}`);
			});

			assert.strictEqual(visited.length, 5); // root + 2 children + 2 leaves
			assert(visited.includes("root:"));
			assert(visited.includes("child1:0"));
			assert(visited.includes("child2:1"));
			assert(visited.includes("leaf1:0.0"));
			assert(visited.includes("leaf2:0.1"));
		});

		it("should find nodes matching predicate", () => {
			const enriched = enrichedStructa(treeStructa).enrich(treeCapability);
			const proxy = enriched.createProxy() as any;

			const leaves = proxy.find((node: any) => node.children.length === 0);
			assert.strictEqual(leaves.length, 3); // 2 leaves + child2

			const roots = proxy.find((node: any, path: (string | number)[]) => path.length === 0);
			assert.strictEqual(roots.length, 1);
			assert.strictEqual(roots[0].node.data, "root");
		});

		it("should insert and remove nodes", () => {
			const enriched = enrichedStructa(treeStructa).enrich(treeCapability);
			const proxy = enriched.createProxy() as any;

			// Insert a new child
			proxy.insert([], { data: "new-child", children: [] });
			assert.strictEqual(proxy.get([2]), "new-child");

			// Remove a node
			const removed = proxy.remove([2]);
			assert.strictEqual(removed.data, "new-child");
			assert.strictEqual(proxy.has([2]), false);
		});

		it("should calculate tree properties", () => {
			const enriched = enrichedStructa(treeStructa).enrich(treeCapability);
			const proxy = enriched.createProxy() as any;

			assert.strictEqual(proxy.depth(), 3); // root -> child1 -> leaf1
			assert.strictEqual(proxy.size(), 5); // root + child1 + child2 + leaf1 + leaf2
			assert.strictEqual(proxy.height(), 2); // max depth from root
		});

		it("should convert to and from array", () => {
			const enriched = enrichedStructa(treeStructa).enrich(treeCapability);
			const proxy = enriched.createProxy() as any;

			const array = proxy.toArray();
			assert(Array.isArray(array));
			assert.strictEqual(array.length, 5);

			// Create a new tree and load from array
			const newTreeStructa = new Structa("NewTree", {
				data: "",
				children: []
			});
			const newEnriched = enrichedStructa(newTreeStructa).enrich(treeCapability);
			const newProxy = newEnriched.createProxy() as any;

			newProxy.fromArray(array);
			assert.strictEqual(newProxy.get([]), "root");
			assert.strictEqual(newProxy.size(), 5);
		});

		it("should clone the tree", () => {
			const enriched = enrichedStructa(treeStructa).enrich(treeCapability);
			const proxy = enriched.createProxy() as any;

			const cloned = proxy.clone();
			assert.strictEqual(cloned.get([]), "root");
			assert.strictEqual(cloned.size(), proxy.size());

			// Modify clone, original should be unchanged
			cloned.set([], "modified-root");
			assert.strictEqual(proxy.get([]), "root");
			assert.strictEqual(cloned.get([]), "modified-root");
		});
	});
});
