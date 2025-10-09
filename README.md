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

config.fluent
  .with("features", ["logging", "metrics"])
  .with("version", "1.1.0")
  .done();

// Create immutable snapshots with builder pattern
const snapshot = config.builder.with({ version: "2.0.0" }).build();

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

### Builder Pattern

Immutable construction:

```typescript
const result = instance.builder
  .with({ prop1: "value1", prop2: "value2" })
  .with(patchObject)
  .build(); // Returns Immutable<T>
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

## API Reference

### Classes

- `AbstractStructu<TState, TIn, TOut>`: Base class with all patterns
- `Structa<TState, TIn, TOut>`: Concrete implementation

### Types

- `Brand<T, B>`: Branded types for nominal typing
- `Immutable<T>`: Readonly branded type
- `Serialiser<T>`: Interface for custom serialization
- `Runnable<I, O>`: Interface for pipeline components

### Aliases

- `S`: Alias for `Structa` class
- `s()`: Builder helper function

## Building

```bash
pnpm install
pnpm run build
pnpm run example
```

## License

MIT
