import { createHash, timingSafeEqual } from "node:crypto";

const HEADER = "x-testhub-webhook-secret";
const SECRET_ENV = "TESTHUB_WEBHOOK_SECRET";

export function hasWebhookSecret(): boolean {
  return Boolean(process.env[SECRET_ENV]?.trim());
}

export function getWebhookSecretHeaderName(): string {
  return HEADER;
}

/** Hashes both values to fixed-length digests before constant-time comparison. */
export function isValidWebhookSecret(provided: string | null | undefined): boolean {
  if (!provided || !hasWebhookSecret()) return false;
  const expected = process.env[SECRET_ENV]!.trim();
  const a = createHash("sha256").update(provided).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}
