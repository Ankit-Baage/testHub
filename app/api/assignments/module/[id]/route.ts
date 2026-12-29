import { NextResponse } from "next/server";
import { requireApiTechLead, requireApiUser } from "../../../../../lib/auth/api";
import { isAdmin } from "../../../../../config/auth";
import { getModuleAssignmentById, updateModuleAssignmentStatus, deactivateModuleAssignment } from "../../../../../lib/data/assignments";
import { recordActivity } from "../../../../../lib/data/activity";
import { pool } from "../../../../../lib/db";
import { parseOptionalDate, parseText } from "../../../projects/_validation";
import { assignmentStatuses } from "../../../../../lib/data/types";
import { canAccessProject } from "../../../../../lib/data/access";

type Ctx = { params: Promise<{ id: string }> };
function parseIdParam(id: string) { return /^\d+$/.test(id) && Number(id) > 0 ? Number(id) : null; }

export async function GET(_request: Request, ctx: Ctx) {
  const result = await requireApiUser();
  if (result.error) return result.error;
  const { id } = await ctx.params;
  const assignmentId = parseIdParam(id);
  if (!assignmentId) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const assignment = await getModuleAssignmentById(assignmentId);
  if (!assignment) return NextResponse.json({ error: "Not found." }, { status: 404 });
  if (!isAdmin(result.user.role) && assignment.assigneeId !== result.user.id) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
  return NextResponse.json({ assignment });
}

export async function PATCH(request: Request, ctx: Ctx) {
  const result = await requireApiTechLead();
  if (result.error) return result.error;
  const { id } = await ctx.params;
  const assignmentId = parseIdParam(id);
  if (!assignmentId) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const existing = await getModuleAssignmentById(assignmentId);
  if (!existing || !(await canAccessProject(result.user, existing.projectId))) return NextResponse.json({ error: "Not found." }, { status: 404 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
  const input = (body ?? {}) as Record<string, unknown>;
  const status = parseText(input.status, "status", 30) as (typeof assignmentStatuses)[number];
  if (!assignmentStatuses.includes(status)) return NextResponse.json({ error: "status is invalid." }, { status: 400 });
  const dueDate = parseOptionalDate(input.dueDate);
  const updated = await updateModuleAssignmentStatus({ assignmentId, status, dueDate });
  if (!updated) return NextResponse.json({ error: "Not found." }, { status: 404 });
  await recordActivity(pool, { actorId: result.user.id, entityType: "test_assignment", entityId: assignmentId, action: "module_assignment.status_changed", details: { projectId: updated.projectId, moduleId: updated.moduleId, assigneeId: updated.assigneeId, status, source: "api" } });
  return NextResponse.json({ assignment: updated });
}

export async function DELETE(_request: Request, ctx: Ctx) {
  const result = await requireApiTechLead();
  if (result.error) return result.error;
  const { id } = await ctx.params;
  const assignmentId = parseIdParam(id);
  if (!assignmentId) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const existing = await getModuleAssignmentById(assignmentId);
  if (!existing || !(await canAccessProject(result.user, existing.projectId))) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const removed = await deactivateModuleAssignment(assignmentId);
  if (!removed) return NextResponse.json({ error: "Not found." }, { status: 404 });
  await recordActivity(pool, { actorId: result.user.id, entityType: "test_assignment", entityId: assignmentId, action: "module_assignment.removed", details: { projectId: removed.projectId, moduleId: removed.moduleId, assigneeId: removed.assigneeId, source: "api" } });
  return NextResponse.json({ ok: true });
}
