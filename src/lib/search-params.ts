/** The router parses ?q=76 as a number, so text parameters are normalised here. */
export function textParam(value: unknown): string {
  return typeof value === "string" || typeof value === "number" || typeof value === "boolean"
    ? String(value).slice(0, 100)
    : "";
}
