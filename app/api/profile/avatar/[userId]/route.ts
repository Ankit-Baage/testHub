import fs from "node:fs/promises";
import { NextResponse } from "next/server";
import { requireApiUser } from "../../../../../lib/auth/api";
import { getUserProfileById } from "../../../../../lib/auth/users";
import {
  avatarMimeForPath,
  resolveAvatarAbsolutePath,
} from "../../../../../lib/data/avatar-paths";
import {
  downloadStorageObject,
  isSupabaseStorageEnabled,
} from "../../../../../lib/storage/supabase";

type Ctx = { params: Promise<{ userId: string }> };

function parseIdParam(id: string): string | null {
  return /^\d+$/.test(id) && Number(id) > 0 ? id : null;
}

export async function GET(_request: Request, ctx: Ctx) {
  const result = await requireApiUser();
  if (result.error) return result.error;

  const { userId: rawUserId } = await ctx.params;
  const userId = parseIdParam(rawUserId);
  if (!userId) return NextResponse.json({ error: "Not found." }, { status: 404 });

  const profile = await getUserProfileById(userId);
  if (!profile?.avatarPath) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const absolute = resolveAvatarAbsolutePath(profile.avatarPath);
  if (!absolute) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  try {
    let body: Uint8Array;
    if (isSupabaseStorageEnabled()) {
      const downloaded = await downloadStorageObject(profile.avatarPath);
      if (!downloaded) return NextResponse.json({ error: "Not found." }, { status: 404 });
      body = downloaded;
    } else {
      const bytes = await fs.readFile(absolute);
      body = new Uint8Array(bytes);
    }
    return new NextResponse(Buffer.from(body), {
      status: 200,
      headers: {
        "content-type": avatarMimeForPath(profile.avatarPath),
        "content-length": String(body.byteLength),
        "cache-control": "private, max-age=60, must-revalidate",
        "x-content-type-options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
}
