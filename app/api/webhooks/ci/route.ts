import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getWebhookSecretHeaderName, hasWebhookSecret, isValidWebhookSecret } from "../../../../lib/webhooks/auth";
import { parseCiWebhookPayload } from "../../../../lib/webhooks/payload";
import { recordCiWebhookEvent } from "../../../../lib/data/webhooks";
import { isBlocked, clearFailures, recordFailure } from "../../../../lib/auth/rate-limit";

const RATE_KEY = "ci-webhook-secret";

export async function POST(request: Request) {
  if (isBlocked(RATE_KEY)) {
    return NextResponse.json({ error: "Too many failed webhook attempts." }, { status: 429 });
  }
  if (!hasWebhookSecret()) {
    return NextResponse.json({ error: "Webhook secret is not configured." }, { status: 503 });
  }

  const provided = request.headers.get(getWebhookSecretHeaderName());
  if (!isValidWebhookSecret(provided)) {
    recordFailure(RATE_KEY);
    return NextResponse.json({ error: "Invalid webhook secret." }, { status: 401 });
  }
  clearFailures(RATE_KEY);

  let raw: unknown;
  try { raw = await request.json(); } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  let payload;
  try {
    payload = parseCiWebhookPayload(raw);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Invalid payload." },
      { status: 400 },
    );
  }

  try {
    const result = await recordCiWebhookEvent(payload);
    if (!result) {
      return NextResponse.json(
        { error: "No active webhook configuration accepts this payload." },
        { status: 403 },
      );
    }
    if (!result.duplicate) {
      revalidatePath("/testing-assignments");
      revalidatePath("/my-dashboard");
      revalidatePath("/projects");
    }
    return NextResponse.json(
      { runId: result.runId, duplicate: result.duplicate },
      { status: result.duplicate ? 200 : 201 },
    );
  } catch (error) {
    console.error("[ci-webhook] failed to record event", error);
    return NextResponse.json({ error: "Webhook could not be recorded." }, { status: 500 });
  }
}
