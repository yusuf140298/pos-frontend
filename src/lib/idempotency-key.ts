/**
 * Random key for the Idempotency-Key header. crypto.randomUUID() only exists in secure
 * contexts (HTTPS or localhost), so plain-HTTP LAN access falls back to getRandomValues().
 */
export function createIdempotencyKey(): string {
  if (typeof crypto.randomUUID === "function") {
    return crypto.randomUUID()
  }

  const bytes = crypto.getRandomValues(new Uint8Array(16))

  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")
}
