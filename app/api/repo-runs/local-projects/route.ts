import { NextResponse } from "next/server";
import { auth } from "../../../../auth";
import {
  getAllowedLocalRoots,
  listAllowedLocalProjects,
  resolveAllowedLocalPath,
} from "../../../../lib/repo-runs/local";

export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ ok: false, message: "You must be signed in." }, { status: 401 });
    }

    const roots = getAllowedLocalRoots();
    const projects = listAllowedLocalProjects(roots);
    const body = (await request.json().catch(() => ({}))) as { path?: string };
    const input = String(body.path ?? "").trim();

    if (!input) {
      return NextResponse.json({
        ok: true,
        roots,
        projects,
        resolved: null,
        enabled: roots.length > 0,
      });
    }

    const resolved = resolveAllowedLocalPath(input, roots);
    return NextResponse.json({ ok: true, roots, projects, resolved, enabled: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not verify this local folder.";
    return NextResponse.json({ ok: false, message }, { status: 400 });
  }
}
