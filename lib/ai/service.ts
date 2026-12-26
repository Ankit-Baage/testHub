import "server-only";

import type { AccessUser } from "../auth/permissions";
import { canAccessProject } from "../data/access";
import { createAiDrafts } from "../data/ai-drafts";
import { ValidationError, parsePositiveId } from "../validation";
import { requestAiSuggestions } from "./client";
import { buildAiProjectContext, contextDigest } from "./context";

export class AiAccessError extends ValidationError {}

/** Shared by the server action and API route so authorization cannot diverge. */
export async function generateDraftsForUser(
  user: AccessUser,
  input: { projectId: unknown; focus?: unknown; maxDrafts?: unknown },
): Promise<number[]> {
  const projectId = parsePositiveId(input.projectId, "projectId");
  const focus = String(input.focus ?? "").trim().slice(0, 2000);
  const rawMax = Number(input.maxDrafts ?? 2);
  const maxDrafts = Number.isFinite(rawMax) ? Math.min(3, Math.max(1, Math.floor(rawMax))) : 2;

  const allowed = await canAccessProject(user, projectId);
  if (!allowed) throw new AiAccessError("You do not have access to this project.");

  const context = await buildAiProjectContext(projectId);
  if (context.modules.length === 0) {
    throw new ValidationError("Create an active module in this project before generating drafts.");
  }

  const generated = await requestAiSuggestions({ context, focus, maxDrafts });
  return createAiDrafts({
    projectId,
    moduleId: context.modules[0].id,
    drafts: generated.suggestions,
    focus,
    verifiedContext: context,
    model: generated.model,
    promptDigest: `${contextDigest(context)}:${generated.promptDigest}`,
    createdBy: user.id,
  });
}
