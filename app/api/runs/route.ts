import { NextResponse } from "next/server";
import { requireApiTechLead, requireApiUser } from "../../../lib/auth/api";
import { getProjectById } from "../../../lib/data/projects";
import { listRunsForUser, createRun } from "../../../lib/data/runs";
import { enqueueRun, getAllowedRunCommands } from "../../../lib/queue/runs";
import { pool } from "../../../lib/db";
import { recordActivity } from "../../../lib/data/activity";
import { parseId, parseText } from "../projects/_validation";

export async function GET(request: Request) {
  const result = await requireApiUser();
  if (result.error) return result.error;
  const url = new URL(request.url);
  const projectIdRaw = url.searchParams.get("projectId");
  const projectId = projectIdRaw && /^\d+$/.test(projectIdRaw) ? Number(projectIdRaw) : undefined;
  const runs = await listRunsForUser(result.user, projectId);
  return NextResponse.json({ runs });
}

export async function POST(request: Request) {
  const result = await requireApiTechLead();
  if (result.error) return result.error;
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
  const input = (body ?? {}) as Record<string, unknown>;
  try {
    const projectId = parseId(input.projectId, "projectId");
    const moduleId = input.moduleId !== undefined && input.moduleId !== null && String(input.moduleId).trim() !== ""
      ? parseId(input.moduleId, "moduleId")
      : null;
    const name = parseText(input.name, "name", 120);
    const commandLabel = parseText(input.commandLabel, "commandLabel", 120);
    const environmentName = parseText(input.environmentName, "environmentName", 120, false);
    const project = await getProjectById(result.user, projectId);
    if (!project) return NextResponse.json({ error: "Project not found." }, { status: 404 });
    if (moduleId !== null) {
      const mod = await pool.query("SELECT id FROM modules WHERE id=$1 AND project_id=$2 AND is_active=TRUE", [moduleId, projectId]);
      if ((mod.rowCount ?? 0) === 0) return NextResponse.json({ error: "Module not found in this project." }, { status: 404 });
    }
    const selected = getAllowedRunCommands().find((c) => c.label === commandLabel);
    if (!selected) return NextResponse.json({ error: "Selected command is not allowed." }, { status: 400 });
    const runId = await createRun({
      projectId, moduleId, name, commandLabel: selected.label, command: selected.command,
      workingDirectory: selected.workingDirectory ?? "", environmentName, triggeredBy: result.user.id,
    });
    try {
      await enqueueRun(runId);
    } catch (error) {
      await pool.query(`UPDATE test_runs SET status='FAILED', error_summary=$2, finished_at=now(), updated_at=now() WHERE id=$1`, [runId, error instanceof Error ? error.message : "Queue enqueue failed"]);
      return NextResponse.json({ error: "Run created but queue enqueue failed.", runId }, { status: 500 });
    }
    await recordActivity(pool, { actorId: result.user.id, entityType: "test_run", entityId: runId, action: "run.queued", details: { projectId, commandLabel: selected.label, source: "api" } });
    return NextResponse.json({ runId }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Invalid request." }, { status: 400 });
  }
}
