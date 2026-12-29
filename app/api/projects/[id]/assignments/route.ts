import { NextResponse } from "next/server";
import { requireApiTechLead, requireApiUser } from "../../../../../lib/auth/api";
import { isAdmin } from "../../../../../config/auth";
import { getProjectById } from "../../../../../lib/data/projects";
import {
  listProjectAssignmentsForProject,
  listModuleAssignmentsForProject,
  upsertProjectAssignment,
  upsertModuleAssignment,
} from "../../../../../lib/data/assignments";
import { recordActivity } from "../../../../../lib/data/activity";
import { pool } from "../../../../../lib/db";
import { parseId, parseOptionalDate, parseText } from "../../_validation";
import { assignmentStatuses, moduleAssignmentPhases, projectPhases, type ModuleAssignmentPhase, type ProjectPhase } from "../../../../../lib/data/types";

type Ctx = { params: Promise<{ id: string }> };
function parseIdParam(id: string) {
  return /^\d+$/.test(id) && Number(id) > 0 ? Number(id) : null;
}

export async function GET(_request: Request, ctx: Ctx) {
  const result = await requireApiUser();
  if (result.error) return result.error;
  const { id } = await ctx.params;
  const projectId = parseIdParam(id);
  if (!projectId) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const project = await getProjectById(result.user, projectId);
  if (!project) return NextResponse.json({ error: "Not found." }, { status: 404 });

  if (!isAdmin(result.user.role)) {
    // Testers see only their own assignments for this project.
    const [projectAssignments, moduleAssignments] = await Promise.all([
      listProjectAssignmentsForProject(projectId),
      listModuleAssignmentsForProject(projectId),
    ]);
    return NextResponse.json({
      projectAssignments: projectAssignments.filter((a) => a.assigneeId === result.user.id),
      moduleAssignments: moduleAssignments.filter((a) => a.assigneeId === result.user.id),
    });
  }

  const [projectAssignments, moduleAssignments] = await Promise.all([
    listProjectAssignmentsForProject(projectId),
    listModuleAssignmentsForProject(projectId),
  ]);
  return NextResponse.json({ projectAssignments, moduleAssignments });
}

export async function POST(request: Request, ctx: Ctx) {
  const result = await requireApiTechLead();
  if (result.error) return result.error;
  const { id } = await ctx.params;
  const projectId = parseIdParam(id);
  if (!projectId) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const projectAccess = await getProjectById(result.user, projectId);
  if (!projectAccess) return NextResponse.json({ error: "Not found." }, { status: 404 });

  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
  const input = (body ?? {}) as Record<string, unknown>;
  try {
    const scope = parseText(input.scope, "scope", 20);
    const assigneeId = parseId(input.assigneeId, "assigneeId");
    const status = parseText(input.status, "status", 30) as (typeof assignmentStatuses)[number];
    if (!assignmentStatuses.includes(status)) return NextResponse.json({ error: "status is invalid." }, { status: 400 });
    const dueDate = parseOptionalDate(input.dueDate);
    const note = parseText(input.note, "note", 2000, false);

    const assignee = await pool.query(
      `SELECT id, name, role FROM users WHERE id = $1 AND role IN ('frontend_engineer', 'backend_engineer', 'tester', 'designer')
        AND team_lead_id = $2 AND is_active = TRUE AND removed_at IS NULL`,
      [assigneeId, result.user.id],
    );
    if (assignee.rowCount === 0) return NextResponse.json({ error: "Select an active member of your team." }, { status: 400 });

    if (scope === "PROJECT") {
      const phase = input.phase === undefined ? projectAccess.phase : String(input.phase);
      if (!projectPhases.includes(phase as ProjectPhase)) return NextResponse.json({ error: "phase is invalid." }, { status: 400 });
      const rolesByPhase: Record<ProjectPhase, string[]> = {
        PLANNING: ["frontend_engineer", "backend_engineer", "tester", "designer"],
        DESIGN: ["designer"],
        PROGRAMMING: ["frontend_engineer", "backend_engineer"],
        TESTING: ["tester"],
        COMPLETE: [],
      };
      if (!rolesByPhase[phase as ProjectPhase].includes(String(assignee.rows[0].role))) return NextResponse.json({ error: "The selected member does not match this phase." }, { status: 400 });
      const assignmentId = await upsertProjectAssignment({
        projectId, assigneeId, assignedBy: Number(result.user.id), status, dueDate, note, phase: phase as ProjectPhase,
      });
      await recordActivity(pool, { actorId: result.user.id, entityType: "project_assignment", entityId: assignmentId, action: "project_assignment.saved", details: { projectId, assigneeId, assigneeName: String(assignee.rows[0].name), phase, status, source: "api" } });
      return NextResponse.json({ assignmentId }, { status: 201 });
    }

    if (scope === "MODULE") {
      const moduleId = parseId(input.moduleId, "moduleId");
      const roleToPhase: Record<string, ModuleAssignmentPhase> = { designer: "DESIGN", frontend_engineer: "FRONTEND", backend_engineer: "BACKEND", tester: "TESTING" };
      const phase = input.phase === undefined ? roleToPhase[String(assignee.rows[0].role)] : String(input.phase);
      if (!moduleAssignmentPhases.includes(phase as ModuleAssignmentPhase)) return NextResponse.json({ error: "phase is invalid." }, { status: 400 });
      const expectedRole: Record<ModuleAssignmentPhase, string> = { DESIGN: "designer", FRONTEND: "frontend_engineer", BACKEND: "backend_engineer", TESTING: "tester" };
      if (String(assignee.rows[0].role) !== expectedRole[phase as ModuleAssignmentPhase]) return NextResponse.json({ error: "The selected member does not match this phase." }, { status: 400 });
      const mod = await pool.query("SELECT id, name, code FROM modules WHERE id = $1 AND project_id = $2 AND is_active = TRUE", [moduleId, projectId]);
      if (mod.rowCount === 0) return NextResponse.json({ error: "Module not found in this project." }, { status: 400 });
      const assignmentId = await upsertModuleAssignment({
        projectId, moduleId, assigneeId, assignedBy: Number(result.user.id), status, dueDate, note, phase: phase as ModuleAssignmentPhase,
      });
      const modulePhase = phase === "DESIGN" ? "DESIGN" : phase === "TESTING" ? "TESTING" : "PROGRAMMING";
      await pool.query("UPDATE modules SET phase = $2, updated_at = now() WHERE id = $1 AND project_id = $3", [moduleId, modulePhase, projectId]);
      await recordActivity(pool, { actorId: result.user.id, entityType: "test_assignment", entityId: assignmentId, action: "module_assignment.saved", details: { projectId, moduleId, moduleName: String(mod.rows[0].name), moduleCode: String(mod.rows[0].code), assigneeId, assigneeName: String(assignee.rows[0].name), phase, status, source: "api" } });
      return NextResponse.json({ assignmentId }, { status: 201 });
    }

    return NextResponse.json({ error: "scope must be PROJECT or MODULE." }, { status: 400 });
  } catch (error) {
    const pg = error as { code?: string };
    if (pg.code === "23503") return NextResponse.json({ error: "Related record not found." }, { status: 400 });
    return NextResponse.json({ error: error instanceof Error ? error.message : "Invalid request." }, { status: 400 });
  }
}
