import { NextResponse } from "next/server";
import { requireApiAdmin, requireApiUser } from "../../../lib/auth/api";
import { canAccessProject } from "../../../lib/data/access";
import { pool } from "../../../lib/db";
import { recordActivity } from "../../../lib/data/activity";
import {
  createSchedule,
  listSchedulesForUser,
  nextRunAt,
  parseScheduleIntervalMinutes,
} from "../../../lib/data/schedules";
import { getAllowedRunCommands } from "../../../lib/queue/runs";
import { parseId, parseText } from "../projects/_validation";

export async function GET(request: Request) {
  const result = await requireApiUser();
  if (result.error) return result.error;

  const url = new URL(request.url);
  const raw = url.searchParams.get("projectId");
  const requested = raw && /^\d+$/.test(raw) ? Number(raw) : null;
  const projectId = requested && (await canAccessProject(result.user, requested)) ? requested : null;
  const schedules = await listSchedulesForUser(result.user, projectId ?? undefined);
  return NextResponse.json({ schedules });
}

export async function POST(request: Request) {
  const result = await requireApiAdmin();
  if (result.error) return result.error;

  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
  const input = (body ?? {}) as Record<string, unknown>;

  try {
    const projectId = parseId(input.projectId, "projectId");
    const name = parseText(input.name, "name", 120);
    const commandLabel = parseText(input.commandLabel, "commandLabel", 120);
    const environmentName = parseText(input.environmentName, "environmentName", 120, false);
    const interval = parseScheduleIntervalMinutes(input.intervalMinutes);
    if (!interval) return NextResponse.json({ error: "Invalid schedule interval." }, { status: 400 });

    const project = await pool.query("SELECT id FROM projects WHERE id=$1 AND is_active=TRUE", [projectId]);
    if ((project.rowCount ?? 0) === 0) return NextResponse.json({ error: "Project not found." }, { status: 404 });

    const selected = getAllowedRunCommands().find((c) => c.label === commandLabel);
    if (!selected) return NextResponse.json({ error: "Selected command is not allowed." }, { status: 400 });

    const id = await createSchedule({
      projectId,
      name,
      commandLabel: selected.label,
      command: selected.command,
      workingDirectory: selected.workingDirectory ?? "",
      environmentName,
      intervalMinutes: interval,
      nextRunAt: nextRunAt(interval),
      createdBy: result.user.id,
    });

    await recordActivity(pool, {
      actorId: result.user.id,
      entityType: "scheduled_run",
      entityId: id,
      action: "scheduled_run.created",
      details: { projectId, commandLabel: selected.label, intervalMinutes: interval, source: "api" },
    });
    return NextResponse.json({ id }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Invalid request." },
      { status: 400 },
    );
  }
}
