export function toJSONPretty(obj: unknown, spaces = 2): string {
  try {
    return JSON.stringify(obj, null, spaces);
  } catch (err) {
    return String(obj);
  }
}
