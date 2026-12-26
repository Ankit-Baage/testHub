import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { requireApiAdmin } from "../../../../../../lib/auth/api";
import { approveAiDraft, getAiDraftByIdForUser } from "../../../../../../lib/data/ai-drafts";
import { ValidationError } from "../../../../../../lib/validation";

type Props = { params: Promise<{ id: string }> };

export async function POST(_request: Request, { params }: Props) {
  const result = await requireApiAdmin();
  if (result.error) return result.error;

  const { id: raw } = await params;
  if (!/^\d+$/.test(raw)) return NextResponse.json({ error: "Invalid draft id." }, { status: 400 });
  const id = Number(raw);

  const draft = await getAiDraftByIdForUser(result.user, id);
  if (!draft) return NextResponse.json({ error: "Draft not found." }, { status: 404 });

  try {
    const approval = await approveAiDraft(id, result.user.id);
    if (!approval.ok) {
      return NextResponse.json(
        { error: approval.reason === "invalid_status" ? "Draft is no longer pending." : "Draft not found." },
        { status: 409 },
      );
    }
    revalidatePath("/ai-drafts");
    revalidatePath(`/ai-drafts/${id}`);
    revalidatePath("/test-cases");
    revalidatePath(`/test-cases/${approval.caseId}`);
    revalidatePath(`/projects/${draft.projectId}`);
    return NextResponse.json({ caseId: approval.caseId }, { status: 201 });
  } catch (error) {
    if (error instanceof ValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ error: "Draft could not be approved." }, { status: 500 });
  }
}
