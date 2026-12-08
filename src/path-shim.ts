// kuromoji expects Node's "path" module, which browsers do not have.
export function join(...parts: string[]): string {
  return parts.join("/").replace(/\/{2,}/g, "/");
}
export default { join };
