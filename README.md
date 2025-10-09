# Structa

*Pronounced: [ˈstrʌk.tʃɜː](https://ipa-reader.com/?text=ˈstrʌk.tʃɜː&voice=Brian)*

A TypeScript library for structured data with fluent, builder, factory, declarative, and pipeline patterns.

## Installation

### From npm

```bash
npm install structa
# or
pnpm add structa
# or
yarn add structa
```

### From GitHub Packages

```bash
npm install @mearman/structa --registry=https://npm.pkg.github.com
# or
pnpm add @mearman/structa --registry=https://npm.pkg.github.com
# or
yarn add @mearman/structa --registry=https://npm.pkg.github.com
```

Alternatively, configure your `.npmrc` file:

```
@mearman:registry=https://npm.pkg.github.com
```

Then install normally:

```bash
npm install @mearman/structa
```

## Overview

Structa provides a flexible, pattern-based approach to working with structured data in TypeScript. It supports multiple programming patterns:

- **Fluent Pattern**: Chain method calls for readable mutations
- **Builder Pattern**: Immutable construction with staged changes
- **Factory Pattern**: Create variants and clones of your data structures
- **Declarative Pattern**: Serialize and deserialize with custom serializers
- **Pipeline Pattern**: Compose runnable transformations

### Specialized Classes

Structa includes specialized classes for common data structures, built on a modular capability system:

- **RunnableStructa**: For pipeline transformations and data processing workflows
- **GraphStructa**: For graph data with nodes, edges, and path finding algorithms
- **TreeStructa**: For hierarchical tree structures with traversal and manipulation operations

### Capability System

The underlying capability system enables composable, type-safe extensions. You can enrich any Structa instance with domain-specific functionality while maintaining full type safety and API consistency.

## Quick Start

```typescript
import { Structa, S, s, type Serialiser } from "structa";

// Define your data structure
type Config = {
  name: string;
  version: string;
  features: string[];
};

// Create a serializer
const serializer: Serialiser<Config> = {
  toJSON: (config) => JSON.stringify(config),
  fromJSON: (blob) => JSON.parse(blob as string),
};

// Create and manipulate with fluent pattern
const config = new S<Config>("Config", {
  name: "MyApp",
  version: "1.0.0",
  features: ["logging"],
});

// Option 1: Traditional fluent pattern
config.fluent
  .with("features", ["logging", "metrics"])
  .with("version", "1.1.0")
  .done();

// Option 2: Cleaner syntax with set() alias
config.set("features", ["logging", "metrics"]).set("version", "1.1.0");

// Option 1: Traditional builder pattern
const snapshot = config.builder.with({ version: "2.0.0" }).build();

// Option 2: Cleaner syntax with merge() alias
const snapshot2 = config.merge({ version: "2.0.0" });

// Serialize and deserialize
const json = config.declarative(serializer).toJSON();
const restored = config.declarative(serializer).fromJSON(json);

// Use the builder helper
const altConfig = s<Config>("Config", {
  name: "AltApp",
  version: "1.0.0",
  features: [],
})
  .with({ features: ["tracing"] })
  .build();

// Specialized class builder helpers
import { rs, gs, ts } from "structa";

// RunnableStructa builder
const runnable = rs("Processor", { config: {} })
  .with({ config: { batchSize: 10 } })
  .build();

// GraphStructa builder
const graph = gs("Network", { nodes: [], edges: [] })
  .with({ nodes: ["A", "B"] })
  .build();

// TreeStructa builder
const tree = ts("Hierarchy", { data: "root", children: [] })
  .with({ children: [{ data: "child", children: [] }] })
  .build();
```

## Patterns

### Fluent Pattern

Mutable updates with method chaining:

```typescript
instance.fluent
  .with("property", value)
  .with("anotherProp", anotherValue)
  .done();
```

**Convenient Alias:** Use `set()` for cleaner syntax:

```typescript
// Equivalent to fluent.with().done()
instance.set("property", value).set("anotherProp", anotherValue);
```

### Builder Pattern

Immutable construction:

```typescript
const result = instance.builder
  .with({ prop1: "value1", prop2: "value2" })
  .with(patchObject)
  .build(); // Returns Immutable<T>
```

**Convenient Alias:** Use `merge()` for cleaner syntax:

```typescript
// Equivalent to builder.with().build()
const result = instance.merge({ prop1: "value1", prop2: "value2" });
```

### Factory Pattern

Create variants:

```typescript
const variant = instance.factory.clone({ modified: "properties" });
const fork = instance.factory.fork({ different: "values" });
```

### Declarative Pattern

Serialization with custom serializers:

```typescript
const serializer: Serialiser<MyType> = {
  toJSON: (state) => JSON.stringify(state),
  fromJSON: (blob) => JSON.parse(blob as string),
};

const json = instance.declarative(serializer).toJSON();
const restored = instance.declarative(serializer).fromJSON(json);
```

### Pipeline Pattern

Compose runnable transformations:

```typescript
const stage1 = new Structa("Stage1", {}, (input) => transform1(input));
const stage2 = new Structa("Stage2", {}, (input) => transform2(input));

const pipeline = stage1.pipe(stage2);
const result = await pipeline.run(initialData);
```

## Specialized Classes

### RunnableStructa - Pipeline Transformations

RunnableStructa enables composable data processing pipelines with both synchronous and asynchronous operations:

```typescript
import { RunnableStructa, rs } from "structa";

// Create a data processing pipeline
const dataProcessor = new RunnableStructa(
  "DataProcessor",
  { batchSize: 10, retries: 3 },
  async (input: string[], state) => {
    const results = [];
    for (let i = 0; i < input.length; i += state.batchSize) {
      const batch = input.slice(i, i + state.batchSize);
      let attempt = 0;
      let success = false;

      while (!success && attempt < state.retries) {
        try {
          const processed = await processBatch(batch);
          results.push(...processed);
          success = true;
        } catch (error) {
          attempt++;
          if (attempt >= state.retries) throw error;
        }
      }
    }
    return results;
  }
);

// Create validation stage
const validator = new RunnableStructa(
  "Validator",
  { rules: ["required", "format"] },
  (data: any[], state) => {
    return data.filter(item => {
      return state.rules.every(rule => validateRule(item, rule));
    });
  }
);

// Create aggregation stage
const aggregator = new RunnableStructa(
  "Aggregator",
  { groupBy: "category" },
  (data: any[], state) => {
    const groups = {};
    data.forEach(item => {
      const key = item[state.groupBy];
      if (!groups[key]) groups[key] = [];
      groups[key].push(item);
    });
    return groups;
  }
);

// Build and execute pipeline
const pipeline = dataProcessor.pipe(validator).pipe(aggregator);
const rawData = ["item1", "item2", "item3"];
const processedData = await pipeline.run(rawData);

// Create runnable with runner method
const transformer = new RunnableStructa("Transformer", { multiplier: 2 })
  .withRunner((input: number[]) => input.map(x => x * 2));

const doubled = await transformer.run([1, 2, 3, 4]); // [2, 4, 6, 8]

// Use builder helper for immutable construction
const formatter = rs("Formatter", { precision: 2 })
  .with({
    precision: 3,
    format: "currency"
  })
  .build()
  .withRunner((input: number[]) =>
    input.map(x => `$${x.toFixed(3)}`)
  );

const formatted = await formatter.run([1.234, 5.678]); // ["$1.234", "$5.678"]
```

## Capability System

The capability system provides a modular, type-safe way to extend Structa instances with domain-specific functionality. Capabilities are composable and maintain full type safety through TypeScript's type system.

### How It Works

Capabilities are implemented as classes that encapsulate specific behaviors. They can be attached to any Structa instance at runtime, enabling dynamic composition of functionality:

```typescript
import { Structa, enrichedStructa } from "structa";
import { myCustomCapability } from "./my-capabilities";

// Create a base Structa instance
const base = new Structa("Base", { data: "value" });

// Enrich with capabilities
const enriched = enrichedStructa(base)
  .enrich(myCustomCapability)
  .createProxy();

// Access capability methods directly
enriched.myCapability.customMethod();
```

### Built-in Capabilities

Structa includes several built-in capabilities that power the specialized classes:

- **RunnableCapability**: Pipeline execution and composition
- **GraphCapability**: Graph operations (nodes, edges, algorithms)
- **TreeCapability**: Tree traversal and manipulation
- **CoreCapability**: Fundamental Structa operations

### Creating Custom Capabilities

You can create custom capabilities to extend Structa with domain-specific functionality:

```typescript
import { Capability } from "structa";

// Define your capability interface
interface ValidationCapability {
  validate(): boolean;
  validateField(field: string): string[];
  getErrors(): Record<string, string[]>;
}

// Implement the capability class
class ValidationCapabilityImpl implements ValidationCapability {
  constructor(private structa: Structa<any>) {}

  validate(): boolean {
    // Implementation
    return true;
  }

  validateField(field: string): string[] {
    // Implementation
    return [];
  }

  getErrors(): Record<string, string[]> {
    // Implementation
    return {};
  }
}

// Create the capability factory
export const validationCapability: Capability<any, { validation: ValidationCapability }> = {
  name: "validation",
  create: (structa) => new ValidationCapabilityImpl(structa)
};

// Use the custom capability
const data = new Structa("Data", { name: "", email: "" });
const enriched = enrichedStructa(data).enrich(validationCapability).createProxy();

if (!enriched.validation.validate()) {
  console.log("Validation errors:", enriched.validation.getErrors());
}
```

### Benefits

- **Type Safety**: Full TypeScript support with autocompletion
- **Composability**: Mix and match capabilities as needed
- **Modularity**: Separate concerns into focused capabilities
- **Extensibility**: Easy to add new functionality without modifying core classes
- **Performance**: Lazy initialization and efficient proxy-based access

## Convenient Method Aliases

Structa provides intuitive aliases inspired by popular libraries like Lodash and Immutable.js:

### `set(key, value)` - Mutable Single Property Update

```typescript
// Instead of: instance.fluent.with("name", "value").done()
instance.set("name", "value");

// Chainable for multiple updates
instance.set("name", "MyApp").set("version", "2.0.0");
```

### `merge(patch)` - Immutable Partial State Merge

```typescript
// Instead of: instance.builder.with({ name: "value" }).build()
const snapshot = instance.merge({ name: "value", version: "2.0.0" });

// Returns frozen Immutable<TState>
```

### Combined Usage Pattern

```typescript
const config = new Structa("Config", { name: "App", version: "1.0.0", enabled: false });

// Mutable updates with set
config.set("enabled", true);

// Create immutable snapshot with merge
const release = config.merge({ version: "1.1.0" });

console.log(config.state.version);  // "1.0.0" (unchanged)
console.log(release.version);        // "1.1.0" (merged snapshot)
```

## API Reference

### Classes

- `AbstractStructa<TState, TIn, TOut>`: Base class with all patterns
- `Structa<TState, TIn, TOut>`: Concrete implementation
- `RunnableStructa<TState, TIn, TOut>`: Pipeline transformations and data processing
- `GraphStructa<TNode, TEdge>`: Graph operations with nodes, edges, and algorithms
- `TreeStructa<T>`: Hierarchical tree structures and operations

### Core Methods

- `set<K>(key: K, value: TState[K]): this` - Mutable update of single property (alias for `fluent.with`)
- `merge(patch: Partial<TState>): Immutable<TState>` - Immutable merge (alias for `builder.with().build()`)
- `update(fn: (draft: TState) => void): this` - Mutable update via callback
- `build(): Immutable<TState>` - Create immutable snapshot

### Types

- `Brand<T, B>`: Branded types for nominal typing
- `Immutable<T>`: Readonly branded type
- `Serialiser<T>`: Interface for custom serialization
- `Runnable<I, O>`: Interface for pipeline components

### Aliases

- `S`: Alias for `Structa` class
- `s()`: Builder helper function
- `RS`: Alias for `RunnableStructa` class
- `GS`: Alias for `GraphStructa` class
- `TS`: Alias for `TreeStructa` class
- `rs()`: RunnableStructa builder helper function
- `gs()`: GraphStructa builder helper function
- `ts()`: TreeStructa builder helper function

## Building

```bash
pnpm install
pnpm run build
pnpm run example
```

## License

MIT
