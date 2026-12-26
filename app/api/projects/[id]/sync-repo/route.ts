import { NextResponse } from "next/server";
import { requireApiUser } from "../../../../../lib/auth/api";
import { canAccessProject } from "../../../../../lib/data/access";
import { getProjectById } from "../../../../../lib/data/projects";
import { syncProjectRepository } from "../../../../../lib/repo-runs/git";
import { recordActivity } from "../../../../../lib/data/activity";
import { pool } from "../../../../../lib/db";

type Context = { params: Promise<{ id: string }> };

export async function POST(_request: Request, context: Context) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const projectId = Number(id);
  if (!Number.isInteger(projectId) || projectId <= 0) {
    return NextResponse.json({ error: "Invalid project id." }, { status: 400 });
  }

  const allowed = await canAccessProject(auth.user, projectId);
  if (!allowed) {
    return NextResponse.json({ error: "Project not found." }, { status: 404 });
  }

  const project = await getProjectById(auth.user, projectId);
  if (!project) {
    return NextResponse.json({ error: "Project not found." }, { status: 404 });
  }
  if (project.sourceType !== "GIT" || !project.sourceLocation) {
    return NextResponse.json(
      { error: "This project does not have a Git repository configured." },
      { status: 400 },
    );
  }

  try {
    const result = await syncProjectRepository({
      projectId: project.id,
      repoUrl: project.sourceLocation,
    });

    await recordActivity(pool, {
      actorId: auth.user.id,
      entityType: "project",
      entityId: project.id,
      action: `project.repo_${result.action}`,
      details: {
        branch: result.branch,
        hasTasksFolder: result.hasTasksFolder,
      },
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to sync repository." },
      { status: 500 },
    );
  }
}
