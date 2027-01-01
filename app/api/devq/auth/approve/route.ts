import { NextResponse } from "next/server";
import { auth } from "../../../../../auth";
import { userMustChangePassword } from "../../../../../lib/auth/users";
import { approveDevqDeviceAuthorization, DevqError } from "../../../../../lib/data/devq";

export async function POST(request: Request) {
  try {
    const session = await auth();
    const user = session?.user as { id?: string } | undefined;
    if (!user?.id) return NextResponse.json({ error: "Sign in to DevQ in this browser first." }, { status: 401 });
    if (await userMustChangePassword(user.id)) return NextResponse.json({ error: "Change your temporary password before authorizing DevQ." }, { status: 403 });
    const body = await request.json().catch(() => null) as { userCode?: unknown } | null;
    await approveDevqDeviceAuthorization(String(body?.userCode ?? ""), user.id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof DevqError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[devq] device authorization failed", error);
    return NextResponse.json({ error: "Could not authorize this DevQ request." }, { status: 500 });
  }
}
