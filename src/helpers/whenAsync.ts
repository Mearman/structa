export async function whenAsync<T, R>(
  cond: boolean,
  value: T,
  fn: (v: T) => Promise<R>
): Promise<T | R> {
  if (cond) return fn(value);
  return value;
}
