import { NextResponse } from "next/server";
import { auth } from "../../../../../auth";
import { getRepoRunById } from "../../../../../lib/data/repo-runs";
import { readRunReportFile } from "../../../../../lib/data/run-reports";

type Props = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Props) {
  const session = await auth();
  const user = session?.user;
  if (!user?.id) {
    return NextResponse.json({ ok: false, message: "You must be signed in." }, { status: 401 });
  }

  const { id } = await params;
  const runId = Number(id);
  if (!Number.isInteger(runId) || runId <= 0) {
    return NextResponse.json({ ok: false, message: "Invalid run id." }, { status: 400 });
  }

  const run = await getRepoRunById(user as Parameters<typeof getRepoRunById>[0], runId);
  if (!run) {
    return NextResponse.json({ ok: false, message: "Run not found." }, { status: 404 });
  }

  const url = new URL(request.url);
  const file = url.searchParams.get("file") || "summary.json";
  const download = url.searchParams.get("download") === "1";
  const content = readRunReportFile(run, file);
  if (content === null) {
    return NextResponse.json({ ok: false, message: "Report file not found." }, { status: 404 });
  }

  const headers = new Headers({ "Content-Type": "text/plain; charset=utf-8" });
  if (download) {
    const name = file.split("/").pop() || "report.txt";
    headers.set("Content-Disposition", `attachment; filename="${name.replace(/[^A-Za-z0-9._-]/g, "_")}"`);
  }
  return new NextResponse(content, { status: 200, headers });
}
