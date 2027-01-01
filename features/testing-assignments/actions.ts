"use server";

import { revalidatePath } from "next/cache";
import { requireTechLead, requireUser } from "../../lib/auth/session";
import { pool } from "../../lib/db";
import { recordActivity } from "../../lib/data/activity";
import { assignmentExecutionModes, testingTypes, type TestingType } from "../../lib/data/types";
import { ensureGithubTestingAssignmentBranch, testingAssignmentBranchName } from "../../lib/repo-runs/github-qa-branch";
import { provisionGithubRepoForTestHub } from "../../lib/repo-runs/github-ci-setup";
import { parseAndValidateRepoUrl } from "../../lib/repo-runs/git";
import { actionFailure, actionSuccess, type ActionState } from "../../lib/action-state";
import { parseDueDate, parseEnum, parsePositiveId, readText, ValidationError } from "../../lib/validation";

function actionMessage(error: unknown): string {
  if (error instanceof ValidationError) return error.message;
  const code = (error as { code?: string })?.code;
  if (code === "23503") return "The selected project, module, or tester was not found.";
  if (code === "23505") return "This testing assignment already exists.";
  return "The testing assignment could not be saved.";
}

function reportUrl(value: unknown): string {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  if (raw.length > 500) throw new ValidationError("Report link must be 500 characters or fewer.");
  let parsed: URL;
  try { parsed = new URL(raw); } catch { throw new ValidationError("Report link must be a valid HTTPS URL."); }
  if (parsed.protocol !== "https:" || parsed.username || parsed.password) {
    throw new ValidationError("Report link must be a valid HTTPS URL without credentials.");
  }
  return parsed.toString();
}

function revalidate(projectId?: number) {
  revalidatePath("/testing-assignments");
  revalidatePath("/my-dashboard");
  revalidatePath("/work");
  if (projectId) {
    revalidatePath(`/projects/${projectId}`);
    revalidatePath("/projects");
  }
}

export async function createTestingAssignmentAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const lead = await requireTechLead();
    const projectId = parsePositiveId(formData.get("projectId"), "projectId");
    const scope = parseEnum(formData.get("scope"), ["PROJECT", "MODULE"] as const, "scope");
    const moduleId = scope === "MODULE" ? parsePositiveId(formData.get("moduleId"), "moduleId") : null;
    const testerId = parsePositiveId(formData.get("testerId"), "testerId");
    const instructions = readText(formData, "instructions", { required: true, max: 4000 });
    const dueDate = parseDueDate(formData.get("dueDate"));
    const executionMode = parseEnum(formData.get("executionMode"), assignmentExecutionModes, "executionMode");
    const types = [...new Set(formData.getAll("testTypes").map((value) => String(value)))] as TestingType[];
    if (types.length === 0 || types.some((type) => !(testingTypes as readonly string[]).includes(type))) {
      throw new ValidationError("Choose at least one valid testing type.");
    }

    const client = await pool.connect();
    let sourceLocation = "";
    let hasGitSource = false;
    let createdAssignmentId = 0;
    try {
      await client.query("BEGIN");
      const project = await client.query(
      `SELECT p.id, p.code, p.tech_lead_id, p.source_type, p.source_location, m.code AS module_code, m.name AS module_name
           FROM projects p LEFT JOIN modules m ON m.id = $2 AND m.project_id = p.id AND m.is_active = TRUE
          WHERE p.id = $1 AND p.is_active = TRUE AND p.tech_lead_id = $3`,
        [projectId, moduleId, lead.id],
      );
      if (!project.rows[0] || (moduleId !== null && !project.rows[0].module_code)) {
        throw new ValidationError("Project or module not found in your team.");
      }
      sourceLocation = String(project.rows[0].source_location ?? "");
      hasGitSource = String(project.rows[0].source_type) === "GIT";
      if (executionMode === "CI") {
        if (!hasGitSource || !sourceLocation) throw new ValidationError("GitHub Actions requires a GitHub repository source on this project.");
        let repo;
        try { repo = parseAndValidateRepoUrl(sourceLocation); }
        catch { throw new ValidationError("GitHub Actions requires a valid GitHub repository URL on this project."); }
        if (repo.provider !== "github" || repo.host !== "github.com") throw new ValidationError("GitHub Actions assignment setup currently supports GitHub.com repositories.");
      }
      const tester = await client.query(
        `SELECT id, name FROM users
          WHERE id = $1 AND is_active = TRUE AND removed_at IS NULL
            AND ((id = $2 AND role = 'tech_lead') OR (team_lead_id = $2 AND role IN ('frontend_engineer', 'backend_engineer', 'tester', 'designer')))` ,
        [testerId, lead.id],
      );
      if (!tester.rows[0]) throw new ValidationError("Choose yourself or an active member from your team.");

      const inserted = await client.query(
        `INSERT INTO testing_assignments
          (project_id, module_id, scope, tester_id, assigned_by, test_types, instructions, due_date, execution_mode)
         VALUES ($1,$2,$3,$4,$5,$6::text[],$7,$8,$9)
         RETURNING id`,
        [projectId, moduleId, scope, testerId, lead.id, types, instructions, dueDate, executionMode],
      );
      const assignmentId = Number(inserted.rows[0].id);
      createdAssignmentId = assignmentId;
      const branchName = executionMode === "CI" ? testingAssignmentBranchName(assignmentId) : "";
      await client.query("UPDATE testing_assignments SET branch_name = $2 WHERE id = $1", [assignmentId, branchName]);
      if (project.rows[0].source_type === "GIT") {
        await client.query(
          `INSERT INTO ci_webhook_configs (project_id, source_name, allowed_events, is_enabled, created_by)
           VALUES ($1, 'github-actions', ARRAY['RUN_COMPLETED','RUN_FAILED']::text[], TRUE, $2)
           ON CONFLICT (project_id) DO UPDATE
             SET source_name = 'github-actions',
                 allowed_events = ARRAY['RUN_COMPLETED','RUN_FAILED']::text[],
                 is_enabled = TRUE,
                 updated_at = now()`,
          [projectId, lead.id],
        );
      }
      await recordActivity(client, {
        actorId: lead.id,
        entityType: "testing_assignment",
        entityId: assignmentId,
        action: "testing_assignment.created",
        details: { projectId, moduleId, moduleName: moduleId === null ? null : String(project.rows[0].module_name), scope, testerId, testerName: String(tester.rows[0].name), testTypes: types, branchName },
      });
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }

    if (executionMode === "CI" && hasGitSource && sourceLocation) {
      try {
        const repo = parseAndValidateRepoUrl(sourceLocation);
        if (repo.provider === "github") {
          await provisionGithubRepoForTestHub(repo, projectId);
          await ensureGithubTestingAssignmentBranch(repo, createdAssignmentId);
        }
      } catch (branchError) {
        const detail = branchError instanceof Error ? branchError.message : "GitHub branch setup failed.";
        revalidate(projectId);
        return actionSuccess(`Testing assignment created, but GitHub could not prepare its branch: ${detail}`);
      }
    }

    revalidate(projectId);
    return actionSuccess("Testing assignment created.");
  } catch (error) {
    return actionFailure(actionMessage(error));
  }
}

export async function startTestingAssignmentAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const user = await requireUser();
    const assignmentId = parsePositiveId(formData.get("assignmentId"), "assignmentId");
    const client = await pool.connect();
    let projectId = 0;
    try {
      await client.query("BEGIN");
      const result = await client.query(
        `SELECT a.project_id, a.module_id, a.scope, a.status, m.name AS module_name
           FROM testing_assignments a LEFT JOIN modules m ON m.id = a.module_id AND m.project_id = a.project_id
          WHERE a.id = $1 AND a.tester_id = $2 AND a.is_active = TRUE FOR UPDATE OF a`,
        [assignmentId, user.id],
      );
      if (!result.rows[0] || !["ASSIGNED", "CHANGES_REQUESTED"].includes(String(result.rows[0].status))) throw new ValidationError("This assignment cannot be started from its current state.");
      projectId = Number(result.rows[0].project_id);
      await client.query("UPDATE testing_assignments SET status = 'IN_PROGRESS', updated_at = now() WHERE id = $1", [assignmentId]);
      await recordActivity(client, {
        actorId: user.id, entityType: "testing_assignment", entityId: assignmentId,
        action: "testing_assignment.started",
        details: { projectId, moduleId: result.rows[0].module_id === null ? null : Number(result.rows[0].module_id), moduleName: result.rows[0].module_name ? String(result.rows[0].module_name) : null, scope: result.rows[0].scope },
      });
      await client.query("COMMIT");
    } catch (error) { await client.query("ROLLBACK"); throw error; }
    finally { client.release(); }
    revalidate(projectId);
    return actionSuccess("Testing work started.");
  } catch (error) { return actionFailure(actionMessage(error)); }
}

export async function submitTestingReportAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const user = await requireUser();
    const assignmentId = parsePositiveId(formData.get("assignmentId"), "assignmentId");
    const summary = readText(formData, "summary", { required: true, max: 4000 });
    const findings = readText(formData, "findings", { max: 12000 });
    const url = reportUrl(formData.get("reportUrl"));
    const branch = readText(formData, "branch", { max: 255 });
    const commitSha = readText(formData, "commitSha", { max: 64 });
    if (commitSha && !/^(?:[a-f0-9]{7,64})$/i.test(commitSha)) throw new ValidationError("Commit SHA is invalid.");

    const client = await pool.connect();
    let projectId = 0;
    try {
      await client.query("BEGIN");
      const assignment = await client.query(
        `SELECT a.project_id, a.module_id, a.scope, a.status, m.name AS module_name
           FROM testing_assignments a LEFT JOIN modules m ON m.id = a.module_id AND m.project_id = a.project_id
          WHERE a.id = $1 AND a.tester_id = $2 AND a.is_active = TRUE FOR UPDATE OF a`,
        [assignmentId, user.id],
      );
      const row = assignment.rows[0];
      if (!row || !["ASSIGNED", "IN_PROGRESS", "CHANGES_REQUESTED"].includes(String(row.status))) {
        throw new ValidationError("This assignment is not ready for a report.");
      }
      projectId = Number(row.project_id);
      await client.query(
        `INSERT INTO testing_assignment_submissions
          (assignment_id, submitted_by, summary, findings, report_url, branch, commit_sha)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [assignmentId, user.id, summary, findings, url, branch, commitSha],
      );
      await client.query("UPDATE testing_assignments SET status = 'UNDER_REVIEW', updated_at = now() WHERE id = $1", [assignmentId]);
      await recordActivity(client, {
        actorId: user.id, entityType: "testing_assignment", entityId: assignmentId,
        action: "testing_assignment.submitted",
        details: { projectId, moduleId: row.module_id === null ? null : Number(row.module_id), moduleName: row.module_name ? String(row.module_name) : null, scope: row.scope, reportUrl: url, branch, commitSha },
      });
      await client.query("COMMIT");
    } catch (error) { await client.query("ROLLBACK"); throw error; }
    finally { client.release(); }
    revalidate(projectId);
    return actionSuccess("Report submitted for lead review.");
  } catch (error) { return actionFailure(actionMessage(error)); }
}

export async function reviewTestingAssignmentAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const lead = await requireTechLead();
    const assignmentId = parsePositiveId(formData.get("assignmentId"), "assignmentId");
    const decision = parseEnum(formData.get("decision"), ["APPROVED", "CHANGES_REQUESTED"] as const, "decision");
    const note = readText(formData, "note", { max: 4000 });
    if (decision === "CHANGES_REQUESTED" && !note) throw new ValidationError("Add a note explaining the requested changes.");
    const client = await pool.connect();
    let projectId = 0;
    try {
      await client.query("BEGIN");
      const assignment = await client.query(
        `SELECT a.project_id, a.module_id, a.scope, a.status, m.name AS module_name
           FROM testing_assignments a JOIN projects p ON p.id = a.project_id
           LEFT JOIN modules m ON m.id = a.module_id AND m.project_id = a.project_id
          WHERE a.id = $1 AND p.tech_lead_id = $2 AND a.is_active = TRUE FOR UPDATE OF a`,
        [assignmentId, lead.id],
      );
      const row = assignment.rows[0];
      if (!row || row.status !== "UNDER_REVIEW") throw new ValidationError("This assignment is not awaiting review.");
      projectId = Number(row.project_id);
      await client.query(
        "INSERT INTO testing_assignment_reviews (assignment_id, reviewed_by, decision, note) VALUES ($1,$2,$3,$4)",
        [assignmentId, lead.id, decision, note],
      );
      await client.query("UPDATE testing_assignments SET status = $2, updated_at = now() WHERE id = $1", [assignmentId, decision]);
      await recordActivity(client, {
        actorId: lead.id, entityType: "testing_assignment", entityId: assignmentId,
        action: decision === "APPROVED" ? "testing_assignment.approved" : "testing_assignment.changes_requested",
        details: { projectId, moduleId: row.module_id === null ? null : Number(row.module_id), moduleName: row.module_name ? String(row.module_name) : null, scope: row.scope, note },
      });
      await client.query("COMMIT");
    } catch (error) { await client.query("ROLLBACK"); throw error; }
    finally { client.release(); }
    revalidate(projectId);
    return actionSuccess(decision === "APPROVED" ? "Testing assignment approved." : "Changes requested from tester.");
  } catch (error) { return actionFailure(actionMessage(error)); }
}

export async function publishTestingReportAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const lead = await requireTechLead();
    const assignmentId = parsePositiveId(formData.get("assignmentId"), "assignmentId");
    const submissionId = parsePositiveId(formData.get("submissionId"), "submissionId");
    const published = String(formData.get("published") ?? "") === "true";
    const result = await pool.query(
      `UPDATE testing_assignment_submissions s
          SET is_published = $3,
              published_by = CASE WHEN $3 THEN $4 ELSE NULL END,
              published_at = CASE WHEN $3 THEN now() ELSE NULL END
         FROM testing_assignments a, projects p
        WHERE s.id = $1 AND s.assignment_id = $2 AND a.id = s.assignment_id AND p.id = a.project_id
          AND p.tech_lead_id = $4 AND a.is_active = TRUE
        RETURNING a.project_id, a.module_id, a.scope, a.id AS assignment_id`,
      [submissionId, assignmentId, published, lead.id],
    );
    if (!result.rows[0]) return actionFailure("Testing report not found in your team.");
    const row = result.rows[0];
    await recordActivity(pool, {
      actorId: lead.id,
      entityType: "testing_assignment",
      entityId: Number(row.assignment_id),
      action: published ? "testing_report.published" : "testing_report.unpublished",
      details: { projectId: Number(row.project_id), moduleId: row.module_id === null ? null : Number(row.module_id), scope: row.scope, submissionId },
    });
    revalidate(Number(row.project_id));
    revalidatePath("/reports");
    return actionSuccess(published ? "Testing report published to the organization." : "Testing report publication removed.");
  } catch (error) {
    return actionFailure(actionMessage(error));
  }
}
