import { NextResponse } from "next/server";
import { requireApiUser } from "../../../../lib/auth/api";
import { canAccessProject } from "../../../../lib/data/access";
import { listAiDraftsForUser } from "../../../../lib/data/ai-drafts";
import { AiAccessError, generateDraftsForUser } from "../../../../lib/ai/service";
import { aiDraftStatuses, type AiDraftStatus } from "../../../../lib/ai/types";
import { ValidationError } from "../../../../lib/validation";

export async function GET(request: Request) {
  const result = await requireApiUser();
  if (result.error) return result.error;

  const url = new URL(request.url);
  const raw = url.searchParams.get("projectId");
  const requested = raw && /^\d+$/.test(raw) ? Number(raw) : null;
  const projectId = requested && (await canAccessProject(result.user, requested)) ? requested : undefined;
  const rawStatus = url.searchParams.get("status");
  const status = aiDraftStatuses.includes(rawStatus as AiDraftStatus)
    ? (rawStatus as AiDraftStatus)
    : undefined;

  const drafts = await listAiDraftsForUser(result.user, { projectId, status });
  return NextResponse.json({ drafts });
}

export async function POST(request: Request) {
  const result = await requireApiUser();
  if (result.error) return result.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const input = (body ?? {}) as Record<string, unknown>;

  try {
    const ids = await generateDraftsForUser(result.user, {
      projectId: input.projectId,
      focus: input.focus,
      maxDrafts: input.maxDrafts,
    });
    return NextResponse.json({ ids }, { status: 201 });
  } catch (error) {
    if (error instanceof AiAccessError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    if (error instanceof ValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ error: "Draft generation could not be completed." }, { status: 500 });
  }
}
