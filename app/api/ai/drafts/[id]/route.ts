import { NextResponse } from "next/server";
import { requireApiUser } from "../../../../../lib/auth/api";
import { getAiDraftByIdForUser, listAiDraftEventsForUser } from "../../../../../lib/data/ai-drafts";

type Props = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Props) {
  const result = await requireApiUser();
  if (result.error) return result.error;

  const { id: raw } = await params;
  if (!/^\d+$/.test(raw)) return NextResponse.json({ error: "Invalid draft id." }, { status: 400 });
  const id = Number(raw);

  const draft = await getAiDraftByIdForUser(result.user, id);
  if (!draft) return NextResponse.json({ error: "Draft not found." }, { status: 404 });
  const events = await listAiDraftEventsForUser(result.user, id);
  return NextResponse.json({ draft, events });
}
