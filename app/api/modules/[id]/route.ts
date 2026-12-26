import { NextResponse } from "next/server";
import { requireApiUser } from "../../../../lib/auth/api";
import { getModuleById } from "../../../../lib/data/projects";
import { canAccessModule } from "../../../../lib/data/access";

type Ctx = { params: Promise<{ id: string }> };
function parseIdParam(id: string) { return /^\d+$/.test(id) && Number(id) > 0 ? Number(id) : null; }

export async function GET(_request: Request, ctx: Ctx) {
  const result = await requireApiUser();
  if (result.error) return result.error;
  const { id } = await ctx.params;
  const moduleId = parseIdParam(id);
  if (!moduleId) return NextResponse.json({ error: "Not found." }, { status: 404 });

  const mod = await getModuleById(moduleId);
  if (!mod) return NextResponse.json({ error: "Not found." }, { status: 404 });

  const allowed = await canAccessModule(result.user, { moduleId: mod.id, projectId: mod.projectId });
  if (!allowed) return NextResponse.json({ error: "Not found." }, { status: 404 });

  return NextResponse.json({ module: mod });
}
