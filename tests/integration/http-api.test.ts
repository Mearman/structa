import assert from "node:assert";
import { describe, it } from "node:test";
import { createServer, IncomingMessage, ServerResponse } from "node:http";
import { RunnableStructa } from "../../src/index";

interface HttpRequest {
	method: string;
	url: string;
	headers: Record<string, string | string[]>;
	body?: string;
}

interface HttpResponse {
	statusCode: number;
	headers: Record<string, string | string[]>;
	body?: string;
}

interface ApiState {
	port: number;
	server?: ReturnType<typeof createServer>;
}

describe("HTTP API with Runnable Structas", () => {
	it("should create a simple HTTP API using runnable pipelines", async () => {
		// Request parser - converts IncomingMessage to structured request
		const requestParser = new RunnableStructa<
			{},
			{ req: IncomingMessage; res: ServerResponse },
			HttpRequest
		>("request-parser", {}).withRunner(async ({ req }) => {
			const method = req.method || "GET";
			const url = req.url || "/";

			// Collect headers
			const headers: Record<string, string | string[]> = {};
			for (const [key, value] of Object.entries(req.headers)) {
				headers[key] = value || "";
			}

			// Read body if present
			let body: string | undefined;
			if (method === "POST" || method === "PUT" || method === "PATCH") {
				const chunks: Buffer[] = [];
				for await (const chunk of req) {
					chunks.push(chunk);
				}
				body = Buffer.concat(chunks).toString();
			}

			return { method, url, headers, body };
		});

		// Base structas for HTTP handling architecture

		// Base Path structa for URL matching and parameter extraction
		class PathStructa<TParams = Record<string, string>> extends RunnableStructa<
			{ pattern: string; paramNames: string[] },
			string,
			{ matches: boolean; params: TParams }
		> {
			constructor(pattern: string, paramNames: string[] = []) {
				super("path", { pattern, paramNames });
				this.withRunner((url, state) => {
					// Simple pattern matching - could be enhanced with regex
					if (state.pattern.includes("*")) {
						// Wildcard matching
						const basePattern = state.pattern.replace("*", "");
						if (url.startsWith(basePattern)) {
							const paramValue = url.slice(basePattern.length);
							const params = state.paramNames.length > 0
								? { [state.paramNames[0]]: paramValue } as TParams
								: {} as TParams;
							return { matches: true, params };
						}
					} else if (url === state.pattern) {
						return { matches: true, params: {} as TParams };
					}

					return { matches: false, params: {} as TParams };
				});
			}
		}

		// Base Handler structa for HTTP request/response handling
		class HandlerStructa<TState = {}, TParams = {}> extends RunnableStructa<
			TState & { allowedMethods: string[] },
			{ request: HttpRequest; params: TParams },
			HttpResponse
		> {
			constructor(kind: string, initialState: Partial<TState & { allowedMethods: string[] }>) {
				super(kind, { allowedMethods: [], ...initialState } as TState & { allowedMethods: string[] });
			}

			// Method to check if the request method is allowed
			protected validateMethod(request: HttpRequest): boolean {
				return (this._state as any).allowedMethods.includes(request.method);
			}

			// Helper to create method not allowed response
			protected methodNotAllowed(): HttpResponse {
				return {
					statusCode: 405,
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						error: "Method Not Allowed",
						allowedMethods: (this._state as any).allowedMethods
					}),
				};
			}
		}

		// Method-specific handler structas
		class GetHandler<TState = {}, TParams = {}> extends HandlerStructa<TState, TParams> {
			constructor(kind: string, initialState: TState) {
				super(kind, { ...initialState, allowedMethods: ["GET"] });
			}
		}

		class PostHandler<TState = {}, TParams = {}> extends HandlerStructa<TState, TParams> {
			constructor(kind: string, initialState: TState) {
				super(kind, { ...initialState, allowedMethods: ["POST"] });
			}
		}

		// Parameter structas for different parameter types
		class PathParamStructa<T = string> extends RunnableStructa<
			{ name: string; defaultValue?: T },
			string,
			T
		> {
			constructor(name: string, defaultValue?: T) {
				super("path-param", { name, defaultValue });
				this.withRunner((value, state) => {
					if (value && value !== "") {
						return value as T;
					}
					return state.defaultValue as T;
				});
			}
		}

		// Endpoint implementations using the base structas (adapted for current router interface)

		// Health endpoint using GetHandler pattern
		const healthEndpoint = new RunnableStructa<
			{ uptime: number; allowedMethods: string[] },
			HttpRequest,
			HttpResponse
		>("health-endpoint", { uptime: 0, allowedMethods: ["GET"] }).withRunner((request, state) => {
			if (!state.allowedMethods.includes(request.method)) {
				return {
					statusCode: 405,
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						error: "Method Not Allowed",
						allowedMethods: state.allowedMethods
					}),
				};
			}

			return {
				statusCode: 200,
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					status: "ok",
					timestamp: new Date().toISOString(),
					uptime: state.uptime
				}),
			};
		});

		// Echo endpoint using PostHandler pattern
		const echoEndpoint = new RunnableStructa<
			{ requestCount: number; allowedMethods: string[] },
			HttpRequest,
			HttpResponse
		>("echo-endpoint", { requestCount: 0, allowedMethods: ["POST"] }).withRunner((request, state) => {
			if (!state.allowedMethods.includes(request.method)) {
				return {
					statusCode: 405,
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						error: "Method Not Allowed",
						allowedMethods: state.allowedMethods
					}),
				};
			}

			return {
				statusCode: 200,
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					echo: request.body ? JSON.parse(request.body) : null,
					method: request.method,
					url: request.url,
					requestCount: state.requestCount + 1,
				}),
			};
		});

		// Greet endpoint using GetHandler pattern with path parameters
		const greetEndpoint = new RunnableStructa<
			{ defaultName: string; allowedMethods: string[] },
			HttpRequest,
			HttpResponse
		>("greet-endpoint", { defaultName: "World", allowedMethods: ["GET"] }).withRunner((request, state) => {
			if (!state.allowedMethods.includes(request.method)) {
				return {
					statusCode: 405,
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						error: "Method Not Allowed",
						allowedMethods: state.allowedMethods
					}),
				};
			}

			// Extract name parameter from URL (simple approach)
			const name = request.url?.split("/greet/")[1] || state.defaultName;

			return {
				statusCode: 200,
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ message: `Hello, ${name}!` }),
			};
		});

		// 404 handler
		const notFoundHandler = new RunnableStructa<
			{ supportedPaths: string[]; allowedMethods: string[] },
			HttpRequest,
			HttpResponse
		>("404-handler", {
			supportedPaths: ["/health", "/echo", "/greet/*"],
			allowedMethods: ["GET", "POST", "PUT", "DELETE", "PATCH"]
		}).withRunner((request, state) => ({
			statusCode: 404,
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				error: "Not Found",
				path: request.url,
				supportedPaths: state.supportedPaths,
				method: request.method
			}),
		}));

		// Router structa that dispatches to appropriate handlers
		// Note: We can't store runnable structas in state due to cloning issues,
		// so we capture them in the closure instead
		const router = new RunnableStructa<{}, HttpRequest, HttpResponse>(
			"router",
			{}
		).withRunner(async (request) => {
			// Route to appropriate handler based on path and method
			if (request.url === "/health") {
				return await healthEndpoint.run(request);
			}

			if (request.url === "/echo") {
				return await echoEndpoint.run(request);
			}

			if (request.url?.startsWith("/greet/")) {
				return await greetEndpoint.run(request);
			}

			// Default to 404
			return await notFoundHandler.run(request);
		});

		// Response writer - sends HttpResponse to ServerResponse
		const responseWriter = new RunnableStructa<
			{},
			{ response: HttpResponse; res: ServerResponse },
			void
		>("response-writer", {}).withRunner(({ response, res }) => {
			res.statusCode = response.statusCode;

			// Set headers
			for (const [key, value] of Object.entries(response.headers)) {
				if (Array.isArray(value)) {
					res.setHeader(key, value);
				} else {
					res.setHeader(key, value);
				}
			}

			// Send body and end response
			if (response.body) {
				res.end(response.body);
			} else {
				res.end();
			}
		});

		// Create a complete API handler that processes the entire request-response cycle
		const apiHandler = new RunnableStructa<
			{},
			{ req: IncomingMessage; res: ServerResponse },
			void
		>("api-handler", {}).withRunner(async ({ req, res }) => {
			try {
				// Parse request
				const method = req.method || "GET";
				const url = req.url || "/";

				const headers: Record<string, string | string[]> = {};
				for (const [key, value] of Object.entries(req.headers)) {
					headers[key] = value || "";
				}

				let body: string | undefined;
				if (method === "POST" || method === "PUT" || method === "PATCH") {
					const chunks: Buffer[] = [];
					for await (const chunk of req) {
						chunks.push(chunk);
					}
					body = Buffer.concat(chunks).toString();
				}

				const request: HttpRequest = { method, url, headers, body };

				// Route and get response
				const response = await router.run(request);

				// Write response
				res.statusCode = response.statusCode;
				for (const [key, value] of Object.entries(response.headers)) {
					if (Array.isArray(value)) {
						res.setHeader(key, value);
					} else {
						res.setHeader(key, value);
					}
				}

				if (response.body) {
					res.end(response.body);
				} else {
					res.end();
				}
			} catch (error) {
				// Error handling
				res.statusCode = 500;
				res.setHeader("Content-Type", "application/json");
				res.end(
					JSON.stringify({
						error: "Internal Server Error",
						message: error instanceof Error ? error.message : String(error),
					})
				);
			}
		});

		// Initialize server on a random port
		const port = 3000 + Math.floor(Math.random() * 1000);
		let server: ReturnType<typeof createServer> | null = null;

		// Server lifecycle management
		const serverManager = new RunnableStructa<{}, "start" | "stop", void>(
			"server-manager",
			{}
		).withRunner(async (action) => {
			if (action === "start") {
				if (server) return; // Already started

				server = createServer(async (req, res) => {
					try {
						// Run the API handler for each request
						await apiHandler.run({ req, res });
					} catch (error) {
						// Error handling - send 500 response
						res.statusCode = 500;
						res.setHeader("Content-Type", "application/json");
						res.end(
							JSON.stringify({
								error: "Internal Server Error",
								message: error instanceof Error ? error.message : String(error),
							})
						);
					}
				});

				await new Promise<void>((resolve, reject) => {
					server!.listen(port, "127.0.0.1", () => {
						const address = server!.address();
						if (typeof address === "object" && address) {
							console.log(`Test server listening on http://127.0.0.1:${address.port}`);
						}
						resolve();
					});
					server!.on("error", reject);
				});
			} else if (action === "stop") {
				if (server) {
					await new Promise<void>((resolve) => {
						server!.close(() => resolve());
					});
					server = null;
				}
			}
		});

		await serverManager.run("start");

		try {
			// Test the API endpoints
			const testEndpoint = async (
				method: string,
				path: string,
				body?: string
			): Promise<{ statusCode: number; data: any }> => {
				const url = `http://127.0.0.1:${port}${path}`;

				const response = await fetch(url, {
					method,
					headers: body ? { "Content-Type": "application/json" } : {},
					body,
				});

				const data = await response.json().catch(() => null);
				return { statusCode: response.status, data };
			};

			// Test health endpoint
			const healthResponse = await testEndpoint("GET", "/health");
			assert.strictEqual(healthResponse.statusCode, 200);
			assert.strictEqual(healthResponse.data.status, "ok");
			assert.ok(healthResponse.data.timestamp);
			assert.ok(typeof healthResponse.data.uptime === "number");

			// Test echo endpoint
			const echoData = { message: "test", number: 42 };
			const echoResponse = await testEndpoint("POST", "/echo", JSON.stringify(echoData));
			assert.strictEqual(echoResponse.statusCode, 200);
			assert.deepStrictEqual(echoResponse.data.echo, echoData);
			assert.strictEqual(echoResponse.data.method, "POST");
			assert.strictEqual(echoResponse.data.url, "/echo");
			assert.strictEqual(echoResponse.data.requestCount, 1);

			// Test greet endpoint
			const greetResponse = await testEndpoint("GET", "/greet/Alice");
			assert.strictEqual(greetResponse.statusCode, 200);
			assert.strictEqual(greetResponse.data.message, "Hello, Alice!");

			// Test greet endpoint with default name
			const greetDefaultResponse = await testEndpoint("GET", "/greet/");
			assert.strictEqual(greetDefaultResponse.statusCode, 200);
			assert.strictEqual(greetDefaultResponse.data.message, "Hello, World!");

			// Test method not allowed
			const methodNotAllowedResponse = await testEndpoint("POST", "/health");
			assert.strictEqual(methodNotAllowedResponse.statusCode, 405);
			assert.strictEqual(methodNotAllowedResponse.data.error, "Method Not Allowed");

			// Test 404 endpoint
			const notFoundResponse = await testEndpoint("GET", "/unknown");
			assert.strictEqual(notFoundResponse.statusCode, 404);
			assert.strictEqual(notFoundResponse.data.error, "Not Found");
			assert.strictEqual(notFoundResponse.data.path, "/unknown");
			assert.ok(Array.isArray(notFoundResponse.data.supportedPaths));

		} finally {
			// Stop the server
			await serverManager.run("stop");
		}
	});

	it("should handle errors gracefully in the API pipeline", async () => {
		// Create a failing router for testing error handling
		const failingRouter = new RunnableStructa<{}, HttpRequest, HttpResponse>(
			"failing-router",
			{}
		).withRunner(() => {
			throw new Error("Router failure");
		});

		// Create a simpler error handling test
		const errorHandlingApi = new RunnableStructa<
			{},
			{ req: IncomingMessage; res: ServerResponse },
			void
		>("error-handling-api", {}).withRunner(async ({ req, res }) => {
			try {
				// Parse request
				const method = req.method || "GET";
				const url = req.url || "/";
				const request: HttpRequest = { method, url, headers: {}, body: undefined };

				// Try to route (will fail)
				await failingRouter.run(request);

				// This shouldn't be reached
				res.statusCode = 200;
				res.end("Success");
			} catch (error) {
				// Error handling
				res.statusCode = 500;
				res.setHeader("Content-Type", "application/json");
				res.end(
					JSON.stringify({
						error: "Pipeline Error",
						message: error instanceof Error ? error.message : String(error),
						originalRequest: { method: req.method, url: req.url },
					})
				);
			}
		});

		// Set up a test server
		const port = 4000 + Math.floor(Math.random() * 1000);
		const server = createServer(async (req, res) => {
			try {
				await errorHandlingApi.run({ req, res });
			} catch (error) {
				// This shouldn't happen with proper error handling
				res.statusCode = 500;
				res.end("Unexpected error");
			}
		});

		await new Promise<void>((resolve) => {
			server.listen(port, "127.0.0.1", () => resolve());
		});

		try {
			// Test that errors are handled gracefully
			const response = await fetch(`http://127.0.0.1:${port}/test`);
			const data = await response.json();

			assert.strictEqual(response.status, 500);
			assert.strictEqual(data.error, "Pipeline Error");
			assert.strictEqual(data.message, "Execution failed: Router failure");
			assert.ok(data.originalRequest);

		} finally {
			await new Promise<void>((resolve) => {
				server.close(() => resolve());
			});
		}
	});
});