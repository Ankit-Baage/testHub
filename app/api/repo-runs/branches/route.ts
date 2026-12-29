import { NextResponse } from "next/server";
import { requireApiUser } from "../../../../lib/auth/api";
import { listRemoteBranches, parseAndValidateRepoUrl } from "../../../../lib/repo-runs/git";
import { isAdmin, isTechLead } from "../../../../config/auth";

export async function POST(request: Request) {
  try {
    const authResult = await requireApiUser();
    if (authResult.error) return authResult.error;
    const user = authResult.user;

    const body = (await request.json().catch(() => ({}))) as { repoUrl?: string };
    const repo = parseAndValidateRepoUrl(String(body.repoUrl ?? ""));
    const result = await listRemoteBranches(repo);
    return NextResponse.json({
      ok: true,
      provider: repo.provider,
      repoUrl: repo.displayUrl,
      defaultBranch: result.defaultBranch,
      branches: result.branches.map((b) => ({
        name: b.name,
        isDefault: b.isDefault,
        protected: b.protected,
        selectable: isAdmin(user.role) || isTechLead(user.role) ? true : !b.protected,
      })),
      role: user.role,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not list branches.";
    return NextResponse.json({ ok: false, message }, { status: 400 });
  }
}
