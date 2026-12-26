export const ciWebhookEvents = ["RUN_COMPLETED", "RUN_FAILED", "RUN_CANCELLED"] as const;
export type CiWebhookEvent = (typeof ciWebhookEvents)[number];

export type CiWebhookPayload = {
  projectId: number;
  source: string;
  event: CiWebhookEvent;
  externalId: string;
  runName: string;
};

const allowedKeys = new Set(["projectId", "source", "event", "externalId", "runName"]);

export function isCiWebhookEvent(value: unknown): value is CiWebhookEvent {
  return (ciWebhookEvents as readonly unknown[]).includes(value);
}

/** Strict allowlisted shape: unknown fields are rejected, not silently trusted. */
export function parseCiWebhookPayload(raw: unknown): CiWebhookPayload {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Webhook body must be a JSON object.");
  }
  const input = raw as Record<string, unknown>;
  for (const key of Object.keys(input)) {
    if (!allowedKeys.has(key)) throw new Error(`Unexpected field: ${key}`);
  }

  const projectRaw = String(input.projectId ?? "").trim();
  if (!/^\d+$/.test(projectRaw)) throw new Error("projectId is invalid.");
  const projectId = Number(projectRaw);
  if (!Number.isSafeInteger(projectId) || projectId <= 0) throw new Error("projectId is invalid.");

  const source = String(input.source ?? "").trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(source)) throw new Error("source is invalid.");

  if (!isCiWebhookEvent(input.event)) throw new Error("event is not allowed.");

  const externalId = String(input.externalId ?? "").trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,119}$/.test(externalId)) {
    throw new Error("externalId is invalid.");
  }

  const rawName = input.runName === undefined ? "" : String(input.runName).trim();
  if (rawName.length > 120) throw new Error("runName is too long.");
  if (rawName && !/^[\w .:/#()-]+$/.test(rawName)) throw new Error("runName is invalid.");

  return {
    projectId,
    source,
    event: input.event,
    externalId,
    runName: rawName || `CI ${input.event}`,
  };
}
