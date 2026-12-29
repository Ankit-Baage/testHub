"use server";

import { revalidatePath } from "next/cache";
import { requireUser, requireAdmin } from "../../lib/auth/session";
import { isAdmin, isTechLead } from "../../config/auth";
import { canAccessProject, canAccessModule } from "../../lib/data/access";
import { pool } from "../../lib/db";
import { recordActivity } from "../../lib/data/activity";
import { createReport, createReportVersion, getReportById, reviewReport, addReportComment, setReportPublished } from "../../lib/data/reports";
import { actionFailure, actionSuccess, type ActionState } from "../../lib/action-state";
import { parsePositiveId, parseOptionalId, readText, ValidationError } from "../../lib/validation";

function message(error: unknown): string {
  if (error instanceof ValidationError) return error.message;
  const pg = error as { code?: string; message?: string };
  if (pg.code === "23503") return "A selected project, module, execution, or run was not found.";
  if (error instanceof Error && ["Report not found.", "Forbidden.", "Only the latest version can be reviewed.", "Only submitted reports can be reviewed."].includes(error.message)) {
    return error.message;
  }
  return "The request could not be completed.";
}

function parseDateOrNull(formData: FormData, name: string): string | null {
  const raw = String(formData.get(name) ?? "").trim();
  if (!raw) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) throw new ValidationError("Testing date must use YYYY-MM-DD.");
  return raw;
}

function parseScope(formData: FormData) {
  const raw = String(formData.get("sourceScope") ?? "MANUAL").trim().toUpperCase();
  if (raw !== "MANUAL" && raw !== "AUTOMATED" && raw !== "BOTH") throw new ValidationError("Source scope is invalid.");
  return raw as "MANUAL" | "AUTOMATED" | "BOTH";
}

function parseIds(formData: FormData, name: string): number[] {
  return formData.getAll(name).map((v) => String(v).trim()).filter(Boolean).map((v) => parsePositiveId(v, name));
}

async function assertProjectAndModule(user: { id: string; role: string }, projectId: number, moduleId: number | null) {
  const projectOk = await canAccessProject(user, projectId);
  if (!projectOk) throw new ValidationError("You do not have access to this project.");
  if (moduleId) {
    const moduleOk = await canAccessModule(user, { moduleId, projectId });
    if (!moduleOk) throw new ValidationError("You do not have access to this module.");
  }
}

export async function createReportAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const user = await requireUser();
    const projectId = parsePositiveId(formData.get("projectId"), "projectId");
    const moduleId = parseOptionalId(formData.get("moduleId"), "moduleId");
    const title = readText(formData, "title", { required: true, max: 200 });
    const summary = readText(formData, "summary", { max: 10000 });
    const issues = readText(formData, "issues", { max: 10000 });
    const observations = readText(formData, "observations", { max: 10000 });
    const recommendation = readText(formData, "recommendation", { max: 5000 });
    const environmentName = readText(formData, "environmentName", { max: 120 });
    const buildVersion = readText(formData, "buildVersion", { max: 120 });
    const testingDate = parseDateOrNull(formData, "testingDate");
    const sourceScope = parseScope(formData);
    const submit = String(formData.get("intent") ?? "draft") === "submit";
    const manualExecutionIds = parseIds(formData, "manualExecutionIds");
    const runIds = parseIds(formData, "runIds");

    await assertProjectAndModule(user, projectId, moduleId);

    if (submit && !summary) throw new ValidationError("Summary is required before submitting.");
    if (submit && manualExecutionIds.length === 0 && runIds.length === 0) {
      throw new ValidationError("Select at least one manual execution or run before submitting.");
    }

    const reportId = await createReport({
      projectId, moduleId, authorId: user.id, title, summary, issues, observations,
      recommendation, environmentName, buildVersion, testingDate, sourceScope,
      manualExecutionIds, runIds, submit,
    });

    await recordActivity(pool, {
      actorId: user.id,
      entityType: "test_report",
      entityId: reportId,
      action: submit ? "report.submitted" : "report.created",
      details: { projectId, moduleId, version: 1 },
    });

    revalidatePath("/reports");
    revalidatePath(`/reports/${reportId}`);
    revalidatePath("/dashboard");
    revalidatePath("/my-dashboard");
    return actionSuccess(submit ? "Report submitted." : "Report draft saved.");
  } catch (error) {
    return actionFailure(message(error));
  }
}

export async function resubmitReportAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const user = await requireUser();
    const reportId = parsePositiveId(formData.get("reportId"), "reportId");
    const title = readText(formData, "title", { required: true, max: 200 });
    const summary = readText(formData, "summary", { max: 10000 });
    const issues = readText(formData, "issues", { max: 10000 });
    const observations = readText(formData, "observations", { max: 10000 });
    const recommendation = readText(formData, "recommendation", { max: 5000 });
    const environmentName = readText(formData, "environmentName", { max: 120 });
    const buildVersion = readText(formData, "buildVersion", { max: 120 });
    const testingDate = parseDateOrNull(formData, "testingDate");
    const sourceScope = parseScope(formData);
    const submit = String(formData.get("intent") ?? "draft") === "submit";
    const manualExecutionIds = parseIds(formData, "manualExecutionIds");
    const runIds = parseIds(formData, "runIds");

    const existing = await getReportById(user, reportId);
    if (!existing) return actionFailure("Report not found.");
    if (existing.authorId !== user.id) return actionFailure("You do not have permission to edit this report.");
    if (existing.status === "APPROVED") return actionFailure("Approved reports cannot be resubmitted.");
    if (existing.status === "SUBMITTED") return actionFailure("Submitted reports cannot be edited until reviewed.");

    await assertProjectAndModule(user, existing.projectId, existing.moduleId);
    if (submit && !summary) throw new ValidationError("Summary is required before submitting.");
    if (submit && manualExecutionIds.length === 0 && runIds.length === 0) {
      throw new ValidationError("Select at least one manual execution or run before submitting.");
    }

    await createReportVersion({
      reportId,
      projectId: existing.projectId,
      authorId: user.id,
      title, summary, issues, observations, recommendation,
      environmentName, buildVersion, testingDate, sourceScope,
      manualExecutionIds, runIds, submit,
    });

    await recordActivity(pool, {
      actorId: user.id,
      entityType: "test_report",
      entityId: reportId,
      action: submit ? "report.resubmitted" : "report.version_saved",
      details: { projectId: existing.projectId },
    });

    revalidatePath("/reports");
    revalidatePath(`/reports/${reportId}`);
    revalidatePath("/dashboard");
    revalidatePath("/my-dashboard");
    return actionSuccess(submit ? "Report resubmitted as a new version." : "Draft version saved.");
  } catch (error) {
    return actionFailure(message(error));
  }
}

export async function reviewReportAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const admin = await requireAdmin();
    const reportId = parsePositiveId(formData.get("reportId"), "reportId");
    const versionId = parsePositiveId(formData.get("versionId"), "versionId");
    const decisionRaw = String(formData.get("decision") ?? "").trim().toUpperCase();
    if (decisionRaw !== "APPROVED" && decisionRaw !== "CHANGES_REQUESTED") {
      return actionFailure("Review decision is invalid.");
    }
    const comment = readText(formData, "comment", { max: 10000 });
    if (decisionRaw === "CHANGES_REQUESTED" && !comment) {
      return actionFailure("Comment is required when requesting changes.");
    }

    await reviewReport({
      reportId,
      versionId,
      reviewerId: admin.id,
      decision: decisionRaw as "APPROVED" | "CHANGES_REQUESTED",
      comment,
    });

    await recordActivity(pool, {
      actorId: admin.id,
      entityType: "test_report",
      entityId: reportId,
      action: decisionRaw === "APPROVED" ? "report.approved" : "report.changes_requested",
      details: { versionId },
    });

    revalidatePath("/reports");
    revalidatePath(`/reports/${reportId}`);
    revalidatePath("/dashboard");
    revalidatePath("/my-dashboard");
    return actionSuccess(decisionRaw === "APPROVED" ? "Report approved." : "Changes requested.");
  } catch (error) {
    return actionFailure(message(error));
  }
}

export async function addReportCommentAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const user = await requireUser();
    const reportId = parsePositiveId(formData.get("reportId"), "reportId");
    const versionId = parseOptionalId(formData.get("versionId"), "versionId");
    const body = readText(formData, "body", { required: true, max: 10000 });

    const report = await getReportById(user, reportId);
    if (!report) return actionFailure("Report not found.");

    await addReportComment({ reportId, versionId, authorId: user.id, body });
    await recordActivity(pool, {
      actorId: user.id,
      entityType: "test_report",
      entityId: reportId,
      action: "report.comment_added",
      details: { versionId },
    });

    revalidatePath(`/reports/${reportId}`);
    return actionSuccess("Comment added.");
  } catch (error) {
    return actionFailure(message(error));
  }
}

export async function setReportPublishedAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const user = await requireUser();
    if (!isAdmin(user.role) && !isTechLead(user.role)) return actionFailure("Only a Tech Lead can publish team testing reports.");
    const reportId = parsePositiveId(formData.get("reportId"), "reportId");
    const published = String(formData.get("published") ?? "") === "true";
    const report = await getReportById(user, reportId);
    if (!report) return actionFailure("Report not found.");
    if (isTechLead(user.role) && !isAdmin(user.role)) {
      const owned = await pool.query("SELECT 1 FROM projects WHERE id = $1 AND tech_lead_id = $2", [report.projectId, user.id]);
      if (!owned.rowCount) return actionFailure("You can only publish reports for your own projects.");
    }
    await setReportPublished({ reportId, published, publishedBy: user.id });
    await recordActivity(pool, {
      actorId: user.id,
      entityType: "test_report",
      entityId: reportId,
      action: published ? "report.published" : "report.unpublished",
      details: {},
    });
    revalidatePath("/reports");
    revalidatePath(`/reports/${reportId}`);
    revalidatePath("/work");
    return actionSuccess(published ? "Report published to your organization." : "Report publication removed.");
  } catch (error) {
    return actionFailure(message(error));
  }
}
