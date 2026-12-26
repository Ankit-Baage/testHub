import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { requireApiAdmin } from "../../../../../../lib/auth/api";
import { getAiDraftByIdForUser, rejectAiDraft } from "../../../../../../lib/data/ai-drafts";

type Props = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Props) {
  const result = await requireApiAdmin();
  if (result.error) return result.error;

  const { id: raw } = await params;
  if (!/^\d+$/.test(raw)) return NextResponse.json({ error: "Invalid draft id." }, { status: 400 });
  const id = Number(raw);

  const draft = await getAiDraftByIdForUser(result.user, id);
  if (!draft) return NextResponse.json({ error: "Draft not found." }, { status: 404 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const note = String((body as Record<string, unknown>)?.note ?? "").trim().slice(0, 500);

  const ok = await rejectAiDraft(id, result.user.id, note);
  if (!ok) return NextResponse.json({ error: "Draft is no longer pending." }, { status: 409 });

  revalidatePath("/ai-drafts");
  revalidatePath(`/ai-drafts/${id}`);
  return NextResponse.json({ ok: true });
}
