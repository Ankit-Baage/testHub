import { NextResponse } from "next/server";
import { auth } from "../../../../auth";
import { userMustChangePassword } from "../../../../lib/auth/users";
import { LocalRunError, issueLocalRunToken } from "../../../../lib/data/local-runs";

export async function POST(request: Request) {
  try {
    const session = await auth();
    const sessionUser = session?.user as { id?: string; role?: string; name?: string | null } | undefined;
    if (!sessionUser?.id || !sessionUser.role) {
      return NextResponse.json({ error: "Sign in to TestHub before preparing a local run." }, { status: 401 });
    }
    if (await userMustChangePassword(sessionUser.id)) {
      return NextResponse.json({ error: "Change your temporary password before preparing a local run." }, { status: 403 });
    }
    const body = await request.json().catch(() => null) as { assignmentId?: unknown } | null;
    const rawId = String(body?.assignmentId ?? "");
    if (!/^\d+$/.test(rawId)) return NextResponse.json({ error: "Assignment ID is invalid." }, { status: 400 });
    const assignmentId = Number(rawId);
    if (!Number.isSafeInteger(assignmentId) || assignmentId <= 0) {
      return NextResponse.json({ error: "Assignment ID is invalid." }, { status: 400 });
    }
    const issued = await issueLocalRunToken({ assignmentId, userId: sessionUser.id, role: sessionUser.role });
    return NextResponse.json({ token: issued.token, expiresAt: issued.expiresAt.toISOString(), testPath: issued.testPath });
  } catch (error) {
    if (error instanceof LocalRunError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[local-run-token] could not create token", error);
    return NextResponse.json({ error: "Could not prepare a local run for this assignment." }, { status: 500 });
  }
}
