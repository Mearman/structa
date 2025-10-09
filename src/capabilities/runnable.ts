import { Capability, RunnableCapability, CapabilityCompatibleInstance } from "./core";

/**
 * Runnable capability implementation for execution and pipeline operations
 */
export class RunnableCapabilityImpl<TIn = unknown, TOut = unknown>
	implements Capability<any, void, RunnableCapability<TIn, TOut>>
{
	readonly name = "runnable";

	private runners = new WeakMap<CapabilityCompatibleInstance<Record<string, unknown>>, (input: TIn, state: Readonly<Record<string, unknown>>) => Promise<TOut> | TOut>();

	apply(instance: any): RunnableCapability<TIn, TOut> {
		const self = this;
		return {
			run: (input: TIn): Promise<TOut> | TOut => {
				const runner = self.runners.get(instance);
				if (!runner) {
					throw new Error(
						`RunnableCapability has no runner configured. Use withRunner() to add one.`
					);
				}

				try {
					const result = runner(input, instance.state || instance);
					// If result is a Promise, wrap it with error handling
					if (result instanceof Promise) {
						return result.catch((error) => {
							const enhancedError = new Error(
								`Execution failed: ${
									error instanceof Error
										? error.message
										: String(error)
								}`
							);
							(enhancedError as any).cause = error;
							throw enhancedError;
						});
					}
					return result;
				} catch (error) {
					// Enhance error with context for sync errors
					const enhancedError = new Error(
						`Execution failed: ${
							error instanceof Error ? error.message : String(error)
						}`
					);
					(enhancedError as any).cause = error;
					throw enhancedError;
				}
			},

			withRunner<TState = Record<string, unknown>>(
				runner: (input: TIn, state: Readonly<TState>) => Promise<TOut> | TOut
			): unknown {
				self.runners.set(instance, runner as (input: TIn, state: Readonly<Record<string, unknown>>) => Promise<TOut> | TOut);
				return instance; // Return the instance for chaining
			},

			pipeWithErrorHandling: <UOut>(
				next: RunnableCapability<TOut, UOut>,
				errorHandler?: (error: Error, input: TIn) => Promise<UOut> | UOut
			): RunnableCapability<TIn, UOut> => {
				const currentRunner = self.runners.get(instance);
				if (!currentRunner) {
					throw new Error(
						`Cannot pipe RunnableCapability without a runner. Use withRunner() first.`
					);
				}

				const composedRunner = async (
					input: TIn,
					state: Readonly<Record<string, unknown>>
				): Promise<UOut> => {
					try {
						const mid = await currentRunner(input, state);
						return await next.run(mid);
					} catch (error) {
						if (errorHandler) {
							return await errorHandler(error as Error, input);
						}
						throw error; // Re-throw if no error handler
					}
				};

				self.runners.set(instance, composedRunner as any);
				return self.apply(instance) as any;
			},

			pipeAll: <TStages extends readonly RunnableCapability<any, any>[]>(
				...stages: TStages
			): RunnableCapability<TIn, any> => {
				const currentRunner = self.runners.get(instance);
				if (!currentRunner) {
					throw new Error(
						`Cannot pipe RunnableCapability without a runner. Use withRunner() first.`
					);
				}

				// Compose all stages sequentially
				const composedRunner = async (
					input: TIn,
					state: Readonly<any>
				): Promise<any> => {
					let result = await currentRunner(input, state);
					for (const stage of stages) {
						result = await stage.run(result);
					}
					return result;
				};

				self.runners.set(instance, composedRunner as any);
				return self.apply(instance) as any;
			},
		};
	}
}

// Export a singleton instance for convenience
export const runnableCapability = new RunnableCapabilityImpl();