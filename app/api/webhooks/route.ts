import { NextResponse } from "next/server";
import { requireApiUser } from "../../../lib/auth/api";
import { canAccessProject } from "../../../lib/data/access";
import { listCiWebhookConfigsForUser } from "../../../lib/data/webhooks";

export async function GET(request: Request) {
  const result = await requireApiUser();
  if (result.error) return result.error;

  const url = new URL(request.url);
  const raw = url.searchParams.get("projectId");
  const requested = raw && /^\d+$/.test(raw) ? Number(raw) : null;
  const projectId = requested && (await canAccessProject(result.user, requested)) ? requested : null;
  const configs = await listCiWebhookConfigsForUser(result.user, projectId ?? undefined);
  return NextResponse.json({ configs });
}
