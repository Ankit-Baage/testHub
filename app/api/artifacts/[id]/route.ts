import { NextResponse } from "next/server";
import fs from "node:fs/promises";
import { requireApiUser } from "../../../../lib/auth/api";
import { getArtifactById, resolveArtifactAbsolutePath } from "../../../../lib/data/artifacts";
import { canAccessManualExecutionArtifact } from "../../../../lib/data/manual-executions";
import { downloadStorageObject, isSupabaseStorageEnabled } from "../../../../lib/storage/supabase";

type Ctx = { params: Promise<{ id: string }> };
function parseIdParam(id: string) { return /^\d+$/.test(id) && Number(id) > 0 ? Number(id) : null; }

export async function GET(_request: Request, ctx: Ctx) {
  const result = await requireApiUser();
  if (result.error) return result.error;
  const { id } = await ctx.params;
  const artifactId = parseIdParam(id);
  if (!artifactId) return NextResponse.json({ error: "Not found." }, { status: 404 });

  const allowed = await canAccessManualExecutionArtifact(result.user, artifactId);
  if (!allowed) return NextResponse.json({ error: "Not found." }, { status: 404 });

  const artifact = await getArtifactById(artifactId);
  if (!artifact) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const absolute = resolveArtifactAbsolutePath(artifact.storagePath);
  if (!absolute) return NextResponse.json({ error: "Not found." }, { status: 404 });

  try {
    let body: Uint8Array;
    if (isSupabaseStorageEnabled()) {
      const downloaded = await downloadStorageObject(artifact.storagePath);
      if (!downloaded) return NextResponse.json({ error: "Not found." }, { status: 404 });
      body = downloaded;
    } else {
      const bytes = await fs.readFile(absolute);
      body = new Uint8Array(bytes);
    }
    return new NextResponse(Buffer.from(body), {
      status: 200,
      headers: {
        "content-type": artifact.mimeType,
        "content-length": String(body.byteLength),
        "content-disposition": `inline; filename="${artifact.originalName.replace(/"/g, "")}"`,
        "x-content-type-options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
}
