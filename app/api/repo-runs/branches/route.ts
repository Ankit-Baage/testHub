import { NextResponse } from "next/server";
import { auth } from "../../../../auth";
import { listRemoteBranches, parseAndValidateRepoUrl } from "../../../../lib/repo-runs/git";

export async function POST(request: Request) {
  try {
    const session = await auth();
    const user = session?.user;
    if (!user?.id) {
      return NextResponse.json({ ok: false, message: "You must be signed in." }, { status: 401 });
    }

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
        selectable: user.role === "admin" ? true : !b.protected,
      })),
      role: user.role,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not list branches.";
    return NextResponse.json({ ok: false, message }, { status: 400 });
  }
}
