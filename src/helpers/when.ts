/**
 * Conditionally apply a function to a value only when predicate is truthy.
 * Example: when(cond, v, x => x.doThing())
 */
export function when<T, R>(
  cond: boolean,
  value: T,
  fn: (v: T) => R
): T | R {
  if (cond) return fn(value);
  return value;
}
